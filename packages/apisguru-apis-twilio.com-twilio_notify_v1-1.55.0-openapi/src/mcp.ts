/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Notify API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link NotifyClient}.
 */
import { z } from "zod";
import { NotifyClient } from "./client";

/** A single MCP tool exposing one Notify API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NotifyClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NotifyClient) => Promise<unknown>;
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
    handler: (args: unknown, client: NotifyClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const sid = z
  .string()
  .min(34)
  .max(34)
  .describe("Twilio resource SID, 34 characters, e.g. IS or CR prefixed");

const serviceSid = z.string().min(34).max(34).describe("SID of the Notify Service (IS...)");
const bindingSid = z.string().min(34).max(34).describe("SID of the Binding (BS...)");

const pageFields = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return in each list page"),
  Page: z.number().int().min(0).optional().describe("The page index, for client state only"),
  PageToken: z.string().optional().describe("The page token provided by the API"),
};

const pushService = z.enum(["gcm", "apn", "fcm"]).describe("The Credential type: gcm, apn or fcm");

const credentialFields = {
  ApiKey: z.string().optional().describe("[GCM only] The Server key of your Firebase project"),
  Certificate: z.string().optional().describe("[APN only] The URL-encoded representation of the certificate"),
  FriendlyName: z.string().max(64).optional().describe("A descriptive string, up to 64 characters"),
  PrivateKey: z.string().optional().describe("[APN only] The URL-encoded representation of the private key"),
  Sandbox: z.boolean().optional().describe("[APN only] Whether to send the credential to sandbox APNs"),
  Secret: z.string().optional().describe("[FCM only] The Server key of your Firebase project"),
};

const createCredentialSchema = z
  .object({
    Type: pushService,
    ...credentialFields,
  })
  .strict();

const updateCredentialSchema = z.object({ ...credentialFields }).strict();

const serviceFields = {
  AlexaSkillId: z.string().optional().describe("Deprecated."),
  ApnCredentialSid: z.string().min(34).max(34).optional().describe("Credential SID to use for APN Bindings"),
  DefaultAlexaNotificationProtocolVersion: z.string().optional().describe("Deprecated."),
  DefaultApnNotificationProtocolVersion: z.string().optional().describe("APNS notification protocol version"),
  DefaultFcmNotificationProtocolVersion: z.string().optional().describe("FCM notification protocol version"),
  DefaultGcmNotificationProtocolVersion: z.string().optional().describe("GCM notification protocol version"),
  DeliveryCallbackEnabled: z.boolean().optional().describe("Enable delivery callbacks, default false"),
  DeliveryCallbackUrl: z.string().optional().describe("URL to send delivery status callbacks"),
  FacebookMessengerPageId: z.string().optional().describe("Deprecated."),
  FcmCredentialSid: z.string().min(34).max(34).optional().describe("Credential SID to use for FCM Bindings"),
  FriendlyName: z.string().max(64).optional().describe("A descriptive string, up to 64 characters"),
  GcmCredentialSid: z.string().min(34).max(34).optional().describe("Credential SID to use for GCM Bindings"),
  LogEnabled: z.boolean().optional().describe("Whether to log notifications, default true"),
  MessagingServiceSid: z.string().min(34).max(34).optional().describe("Messaging Service SID for SMS Bindings"),
};

const createServiceSchema = z.object({ ...serviceFields }).strict();
const updateServiceSchema = z.object({ ...serviceFields }).strict();

const bindingType = z
  .enum(["apn", "gcm", "sms", "fcm", "facebook-messenger", "alexa"])
  .describe("The transport technology: apn, fcm, gcm, sms or facebook-messenger");

const listBindingSchema = z
  .object({
    ServiceSid: serviceSid,
    StartDate: z.string().optional().describe("Only include usage on or after this date, formatted YYYY-MM-DD"),
    EndDate: z.string().optional().describe("Only include usage on or before this date, formatted YYYY-MM-DD"),
    Identity: z.array(z.string()).optional().describe("The User identity values of the resources to read"),
    Tag: z.array(z.string()).max(5).optional().describe("Only list Bindings that have all of the specified Tags"),
    ...pageFields,
  })
  .strict();

const createBindingSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: z.string().min(1).describe("The identity that uniquely identifies the Binding's User"),
    BindingType: bindingType,
    Address: z.string().min(1).describe("The channel-specific address, e.g. a device token or phone number"),
    CredentialSid: z.string().min(34).max(34).optional().describe("Credential SID overriding the Service one"),
    Endpoint: z.string().optional().describe("Deprecated."),
    NotificationProtocolVersion: z.string().optional().describe("Protocol version used to send the notification"),
    Tag: z.array(z.string()).max(20).optional().describe("Tags used to select the Bindings to notify"),
  })
  .strict();

const notificationPriority = z.enum(["high", "low"]).describe("The priority of the notification");

const createNotificationSchema = z
  .object({
    ServiceSid: serviceSid,
    Action: z.string().optional().describe("The actions to display for the notification"),
    Alexa: z.unknown().optional().describe("Deprecated."),
    Apn: z.unknown().optional().describe("The APNS-specific payload"),
    Body: z.string().optional().describe("The notification text"),
    Data: z.unknown().optional().describe("Custom key-value pairs of the notification payload"),
    DeliveryCallbackUrl: z.string().optional().describe("URL to send webhooks"),
    FacebookMessenger: z.unknown().optional().describe("Deprecated."),
    Fcm: z.unknown().optional().describe("The FCM-specific payload"),
    Gcm: z.unknown().optional().describe("The GCM-specific payload"),
    Identity: z.array(z.string()).max(20).optional().describe("Identity values to deliver the notification to"),
    Priority: notificationPriority.optional(),
    Segment: z.array(z.string()).optional().describe("The Segment resource is deprecated, use Tag instead"),
    Sms: z.unknown().optional().describe("The SMS-specific payload"),
    Sound: z.string().optional().describe("The name of the sound to be played"),
    Tag: z.array(z.string()).max(5).optional().describe("Tags selecting the Bindings to notify"),
    Title: z.string().optional().describe("The notification title"),
    ToBinding: z.array(z.string()).optional().describe("Destination addresses specified as JSON strings"),
    Ttl: z.number().int().min(0).max(2_419_200).optional().describe("How long, in seconds, the notification is valid"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_credentials",
    description: "Lists the push credentials stored on the Twilio account.",
    method: "GET",
    path: "/v1/Credentials",
    inputSchema: z.object({ ...pageFields }).strict(),
    handler: (input, client) => client.listCredentials(input),
  }),
  defineTool({
    name: "create_credential",
    description: "Creates a push credential for APN, FCM or GCM.",
    method: "POST",
    path: "/v1/Credentials",
    inputSchema: createCredentialSchema,
    handler: (input, client) => client.createCredential(input),
  }),
  defineTool({
    name: "delete_credential",
    description: "Deletes a push credential by SID.",
    method: "DELETE",
    path: "/v1/Credentials/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteCredential(input.Sid),
  }),
  defineTool({
    name: "fetch_credential",
    description: "Fetches a single push credential by SID.",
    method: "GET",
    path: "/v1/Credentials/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchCredential(input.Sid),
  }),
  defineTool({
    name: "update_credential",
    description: "Updates the certificate, key or friendly name of a credential.",
    method: "POST",
    path: "/v1/Credentials/{Sid}",
    inputSchema: z.object({ Sid: sid, body: updateCredentialSchema }).strict(),
    handler: (input, client) => client.updateCredential(input.Sid, input.body),
  }),
  defineTool({
    name: "list_services",
    description: "Lists the Notify services of the account, optionally filtered by friendly name.",
    method: "GET",
    path: "/v1/Services",
    inputSchema: z.object({ FriendlyName: z.string().optional(), ...pageFields }).strict(),
    handler: (input, client) => client.listServices(input),
  }),
  defineTool({
    name: "create_service",
    description: "Creates a Notify service that groups bindings and credentials.",
    method: "POST",
    path: "/v1/Services",
    inputSchema: createServiceSchema,
    handler: (input, client) => client.createService(input),
  }),
  defineTool({
    name: "delete_service",
    description: "Deletes a Notify service and its dependent resources.",
    method: "DELETE",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({ Sid: serviceSid }).strict(),
    handler: (input, client) => client.deleteService(input.Sid),
  }),
  defineTool({
    name: "fetch_service",
    description: "Fetches a single Notify service by SID.",
    method: "GET",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({ Sid: serviceSid }).strict(),
    handler: (input, client) => client.fetchService(input.Sid),
  }),
  defineTool({
    name: "update_service",
    description: "Updates the credentials, callbacks or logging of a Notify service.",
    method: "POST",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({ Sid: serviceSid, body: updateServiceSchema }).strict(),
    handler: (input, client) => client.updateService(input.Sid, input.body),
  }),
  defineTool({
    name: "list_bindings",
    description: "Lists the device bindings of a service, filtered by identity, tag or date range.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Bindings",
    inputSchema: listBindingSchema,
    handler: (input, client) => {
      const { ServiceSid: sidValue, ...params } = input;
      return client.listBindings(sidValue, params);
    },
  }),
  defineTool({
    name: "create_binding",
    description: "Registers a device binding (APN, FCM, GCM, SMS or Messenger) on a service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Bindings",
    inputSchema: createBindingSchema,
    handler: (input, client) => {
      const { ServiceSid: sidValue, ...body } = input;
      return client.createBinding(sidValue, body);
    },
  }),
  defineTool({
    name: "delete_binding",
    description: "Deletes a device binding from a service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Bindings/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: bindingSid }).strict(),
    handler: (input, client) => client.deleteBinding(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "fetch_binding",
    description: "Fetches a single device binding of a service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Bindings/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: bindingSid }).strict(),
    handler: (input, client) => client.fetchBinding(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "create_notification",
    description: "Sends a notification to every binding selected by identity or tag.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Notifications",
    inputSchema: createNotificationSchema,
    handler: (input, client) => {
      const { ServiceSid: sidValue, ...body } = input;
      return client.createNotification(sidValue, body);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NotifyClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
