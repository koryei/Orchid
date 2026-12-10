import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the ZoomConnect SMS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-zoomconnect.com-1-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const bodySchema = z
  .object({ body: z.record(z.string(), z.unknown()).describe("JSON request body") })
  .strict();

const emailParam = z.string().min(1).describe("email address");
const idParam = z.string().min(1).describe("resource identifier");
const intIdParam = z.number().int().describe("numeric identifier");

const statisticsSchema = z
  .object({
    from: z.string().min(1).optional().describe("start date, format dd-MM-yyyy"),
    to: z.string().min(1).optional().describe("end date, format dd-MM-yyyy"),
    userEmailAddress: z.string().min(1).optional().describe("statistics for a single user"),
    campaign: z.string().min(1).optional().describe("campaign name filter"),
    includeRefundedAndOptout: z.boolean().optional().describe("include refunded and optout counts"),
    calculateCreditValue: z.boolean().optional().describe("calculate using credit value"),
  })
  .strict();

const messagesSchema = z
  .object({
    pageSize: z.number().int().positive().optional().describe("elements per page"),
    page: z.number().int().positive().optional().describe("page number"),
    type: z.enum(["OUTBOUND", "INBOUND"]).optional().describe("message type filter"),
    status: z
      .enum(["SCHEDULED", "UNKNOWN", "SENT", "FAILED", "FAILED_REFUNDED", "FAILED_OPTOUT", "DELIVERED"])
      .optional()
      .describe("message status filter"),
    fromDateTimeSent: z.string().min(1).optional().describe("sent after, format yyyyMMdd"),
    toDateTimeSent: z.string().min(1).optional().describe("sent before, format yyyyMMdd"),
    fromDateTimeReceived: z.string().min(1).optional().describe("received after, format yyyyMMdd"),
    toDateTimeReceived: z.string().min(1).optional().describe("received before, format yyyyMMdd"),
    fromNumber: z.string().min(1).optional().describe("sender number"),
    toNumber: z.string().min(1).optional().describe("recipient number"),
    message: z.string().min(1).optional().describe("message text search"),
    campaign: z.string().min(1).optional().describe("campaign filter"),
    dataField: z.string().min(1).optional().describe("data field filter"),
    deleted: z.boolean().optional().describe("only deleted or not deleted"),
    read: z.boolean().optional().describe("only read or unread inbox messages"),
    repliesToMessageId: z.string().min(1).optional().describe("inbox replies to a message id"),
  })
  .strict();

const voiceMessagesSchema = z
  .object({
    pageSize: z.number().int().positive().optional().describe("elements per page"),
    page: z.number().int().positive().optional().describe("page number"),
    status: z
      .enum(["SCHEDULED", "UNKNOWN", "SENT", "FAILED", "FAILED_REFUNDED", "FAILED_OPTOUT", "DELIVERED"])
      .optional()
      .describe("message status filter"),
    fromDateTimeSent: z.string().min(1).optional().describe("sent after, format yyyyMMdd"),
    toDateTimeSent: z.string().min(1).optional().describe("sent before, format yyyyMMdd"),
    toNumber: z.string().min(1).optional().describe("recipient number"),
    message: z.string().min(1).optional().describe("message text search"),
    campaign: z.string().min(1).optional().describe("campaign filter"),
    dataField: z.string().min(1).optional().describe("data field filter"),
    deleted: z.boolean().optional().describe("only deleted or not deleted"),
  })
  .strict();

const sendUrlParamsSchema = z
  .object({
    recipientNumber: z.string().min(1).describe("phone number of the recipient"),
    message: z.string().min(1).describe("message to send"),
    dateToSend: z.string().min(1).optional().describe("scheduled date, format yyyyMMddHHmm"),
    campaign: z.string().min(1).optional().describe("campaign name"),
    dataField: z.string().min(1).optional().describe("extra data"),
  })
  .strict();

const sendUrlTokenSchema = z
  .object({
    token: z.string().min(1).describe("URL sending token"),
    recipientNumber: z.string().min(1).describe("phone number of the recipient"),
    message: z.string().min(1).describe("message to send"),
    dateToSend: z.string().min(1).optional().describe("scheduled date, format yyyyMMddHHmm"),
    campaign: z.string().min(1).optional().describe("campaign name"),
    dataField: z.string().min(1).optional().describe("extra data"),
  })
  .strict();

const singleAudioSchema = z
  .object({
    recipientNumber: z.string().min(1).describe("phone number of the recipient"),
    file: z.string().min(1).describe("audio file contents (MP3 or WAV)"),
    campaign: z.string().min(1).optional().describe("campaign name"),
    dataField: z.string().min(1).optional().describe("extra data"),
    retryCount: z.number().int().nonnegative().optional().describe("retries for unanswered calls"),
    retryMinimumInterval: z.number().int().nonnegative().optional().describe("minimum retry interval"),
    retryMaximumInterval: z.number().int().nonnegative().optional().describe("maximum retry interval"),
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => run<Schema>(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      "get_balance",
      "Returns your account's credit balance.",
      "GET",
      "/api/rest/v1/account/balance",
      "getBalance",
      emptySchema,
      async () => client.getBalance()
    ),
    defineTool(
      "get_statistics",
      "Returns data from the statistics report, optionally by credit value.",
      "GET",
      "/api/rest/v1/account/statistics",
      "getStatistics",
      statisticsSchema,
      async (parsed) => client.getStatistics(parsed)
    ),
    defineTool(
      "transfer_credits",
      "Transfers credits between two users in the same team.",
      "POST",
      "/api/rest/v1/account/transfer",
      "transfer",
      bodySchema,
      async (parsed) => client.transfer(parsed.body as never)
    ),
    defineTool(
      "search_user",
      "Finds a user for a particular email address.",
      "GET",
      "/api/rest/v1/account/user",
      "search",
      z.object({ searchEmail: emailParam }).strict(),
      async (parsed) => client.searchUser(parsed.searchEmail)
    ),
    defineTool(
      "create_user",
      "Creates a new sub-account in your team.",
      "PUT",
      "/api/rest/v1/account/user",
      "create",
      bodySchema,
      async (parsed) => client.createUser(parsed.body as never)
    ),
    defineTool(
      "get_user",
      "Gets a user from a given user id.",
      "GET",
      "/api/rest/v1/account/user/{userId}",
      "getUser",
      z.object({ userId: intIdParam }).strict(),
      async (parsed) => client.getUser(parsed.userId)
    ),
    defineTool(
      "update_user",
      "Updates a sub-account in your team.",
      "POST",
      "/api/rest/v1/account/user/{userId}",
      "update",
      z.object({ userId: intIdParam, body: z.record(z.string(), z.unknown()) }).strict(),
      async (parsed) => client.updateUser(parsed.userId, parsed.body as never)
    ),
    defineTool(
      "list_contacts",
      "Returns all contacts.",
      "GET",
      "/api/rest/v1/contacts/all",
      "all",
      emptySchema,
      async () => client.listContacts()
    ),
    defineTool(
      "create_contact",
      "Creates a contact.",
      "POST",
      "/api/rest/v1/contacts/create",
      "create",
      bodySchema,
      async (parsed) => client.createContact(parsed.body as never)
    ),
    defineTool(
      "delete_contact",
      "Deletes a contact.",
      "DELETE",
      "/api/rest/v1/contacts/{contactId}",
      "delete",
      z.object({ contactId: idParam }).strict(),
      async (parsed) => client.deleteContact(parsed.contactId)
    ),
    defineTool(
      "get_contact",
      "Returns details for a single contact.",
      "GET",
      "/api/rest/v1/contacts/{contactId}",
      "get",
      z.object({ contactId: idParam }).strict(),
      async (parsed) => client.getContact(parsed.contactId)
    ),
    defineTool(
      "update_contact",
      "Updates a contact.",
      "POST",
      "/api/rest/v1/contacts/{contactId}",
      "update",
      z.object({ contactId: idParam, body: z.record(z.string(), z.unknown()) }).strict(),
      async (parsed) => client.updateContact(parsed.contactId, parsed.body as never)
    ),
    defineTool(
      "remove_contact_from_group_get",
      "Remove a contact from a group (GET variant).",
      "GET",
      "/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}",
      "removeFromGroup",
      z.object({ contactId: idParam, groupId: idParam }).strict(),
      async (parsed) => client.removeContactFromGroupGet(parsed.contactId, parsed.groupId)
    ),
    defineTool(
      "remove_contact_from_group_post",
      "Remove a contact from a group (POST variant).",
      "POST",
      "/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}",
      "removeFromGroup",
      z.object({ contactId: idParam, groupId: idParam }).strict(),
      async (parsed) => client.removeContactFromGroupPost(parsed.contactId, parsed.groupId)
    ),
    defineTool(
      "add_contact_to_group_get",
      "Add a contact to a group (GET variant).",
      "GET",
      "/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}",
      "addToGroup",
      z.object({ contactId: idParam, groupId: idParam }).strict(),
      async (parsed) => client.addContactToGroupGet(parsed.contactId, parsed.groupId)
    ),
    defineTool(
      "add_contact_to_group_post",
      "Add a contact to a group (POST variant).",
      "POST",
      "/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}",
      "addToGroup",
      z.object({ contactId: idParam, groupId: idParam }).strict(),
      async (parsed) => client.addContactToGroupPost(parsed.contactId, parsed.groupId)
    ),
    defineTool(
      "list_groups",
      "Returns all groups.",
      "GET",
      "/api/rest/v1/groups/all",
      "all",
      emptySchema,
      async () => client.listGroups()
    ),
    defineTool(
      "create_group",
      "Create a group.",
      "POST",
      "/api/rest/v1/groups/create",
      "create",
      bodySchema,
      async (parsed) => client.createGroup(parsed.body as never)
    ),
    defineTool(
      "delete_group",
      "Deletes a group.",
      "DELETE",
      "/api/rest/v1/groups/{groupId}",
      "delete",
      z.object({ groupId: idParam }).strict(),
      async (parsed) => client.deleteGroup(parsed.groupId)
    ),
    defineTool(
      "get_group",
      "Returns details for a single group.",
      "GET",
      "/api/rest/v1/groups/{groupId}",
      "get",
      z.object({ groupId: idParam }).strict(),
      async (parsed) => client.getGroup(parsed.groupId)
    ),
    defineTool(
      "update_group",
      "Update a group.",
      "POST",
      "/api/rest/v1/groups/{groupId}",
      "update",
      z.object({ groupId: idParam, body: z.record(z.string(), z.unknown()) }).strict(),
      async (parsed) => client.updateGroup(parsed.groupId, parsed.body as never)
    ),
    defineTool(
      "add_group_contact_get",
      "Add a contact to a group (GET variant).",
      "GET",
      "/api/rest/v1/groups/{groupId}/addContact/{contactId}",
      "addContact",
      z.object({ groupId: idParam, contactId: idParam }).strict(),
      async (parsed) => client.addGroupContactGet(parsed.groupId, parsed.contactId)
    ),
    defineTool(
      "add_group_contact_post",
      "Add a contact to a group (POST variant).",
      "POST",
      "/api/rest/v1/groups/{groupId}/addContact/{contactId}",
      "addContact",
      z.object({ groupId: idParam, contactId: idParam }).strict(),
      async (parsed) => client.addGroupContactPost(parsed.groupId, parsed.contactId)
    ),
    defineTool(
      "remove_group_contact_get",
      "Remove a contact from a group (GET variant).",
      "GET",
      "/api/rest/v1/groups/{groupId}/removeContact/{contactId}",
      "removeContact",
      z.object({ groupId: idParam, contactId: idParam }).strict(),
      async (parsed) => client.removeGroupContactGet(parsed.groupId, parsed.contactId)
    ),
    defineTool(
      "remove_group_contact_post",
      "Remove a contact from a group (POST variant).",
      "POST",
      "/api/rest/v1/groups/{groupId}/removeContact/{contactId}",
      "removeContact",
      z.object({ groupId: idParam, contactId: idParam }).strict(),
      async (parsed) => client.removeGroupContactPost(parsed.groupId, parsed.contactId)
    ),
    defineTool(
      "list_messages",
      "Returns all messages with optional filtering and paging.",
      "GET",
      "/api/rest/v1/messages/all",
      "all",
      messagesSchema,
      async (parsed) => client.listMessages(parsed)
    ),
    defineTool(
      "analyse_full",
      "Returns full analysis of a message.",
      "POST",
      "/api/rest/v1/messages/analyse/full",
      "analyse-full",
      bodySchema,
      async (parsed) => client.analyseFull(parsed.body as never)
    ),
    defineTool(
      "analyse_message_credit_cost",
      "Returns the credits required to send the message.",
      "POST",
      "/api/rest/v1/messages/analyse/message-credit-cost",
      "analyse-message-credit-cost",
      bodySchema,
      async (parsed) => client.analyseMessageCreditCost(parsed.body as never)
    ),
    defineTool(
      "analyse_message_encoding",
      "Returns the encoding required to send the message.",
      "POST",
      "/api/rest/v1/messages/analyse/message-encoding",
      "analyse-message-encoding",
      bodySchema,
      async (parsed) => client.analyseMessageEncoding(parsed.body as never)
    ),
    defineTool(
      "analyse_message_length",
      "Returns the number of characters of the message.",
      "POST",
      "/api/rest/v1/messages/analyse/message-length",
      "analyse-message-length",
      bodySchema,
      async (parsed) => client.analyseMessageLength(parsed.body as never)
    ),
    defineTool(
      "analyse_message_length_within_max_allowed",
      "Returns whether the message length is within the maximum allowed.",
      "POST",
      "/api/rest/v1/messages/analyse/message-length-within-max-allowed",
      "analyse-",
      bodySchema,
      async (parsed) => client.analyseMessageLengthWithinMaxAllowed(parsed.body as never)
    ),
    defineTool(
      "analyse_number_of_messages",
      "Returns the number of SMS parts the message would be sent as.",
      "POST",
      "/api/rest/v1/messages/analyse/number-of-messages",
      "analyse-number-of-messages",
      bodySchema,
      async (parsed) => client.analyseNumberOfMessages(parsed.body as never)
    ),
    defineTool(
      "delete_message",
      "Deletes a message.",
      "DELETE",
      "/api/rest/v1/messages/{messageId}",
      "delete",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.deleteMessage(parsed.messageId)
    ),
    defineTool(
      "get_message",
      "Returns details for a single message.",
      "GET",
      "/api/rest/v1/messages/{messageId}",
      "get",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.getMessage(parsed.messageId)
    ),
    defineTool(
      "mark_message_read_post",
      "Marks a message as read (POST variant).",
      "POST",
      "/api/rest/v1/messages/{messageId}/markRead",
      "markRead",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.markMessageReadPost(parsed.messageId)
    ),
    defineTool(
      "mark_message_read_put",
      "Marks a message as read (PUT variant).",
      "PUT",
      "/api/rest/v1/messages/{messageId}/markRead",
      "markRead",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.markMessageReadPut(parsed.messageId)
    ),
    defineTool(
      "mark_message_unread_post",
      "Marks a message as unread (POST variant).",
      "POST",
      "/api/rest/v1/messages/{messageId}/markUnread",
      "markUnread",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.markMessageUnreadPost(parsed.messageId)
    ),
    defineTool(
      "mark_message_unread_put",
      "Marks a message as unread (PUT variant).",
      "PUT",
      "/api/rest/v1/messages/{messageId}/markUnread",
      "markUnread",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.markMessageUnreadPut(parsed.messageId)
    ),
    defineTool(
      "get_send_example",
      "Returns an example payload for sending a single message.",
      "GET",
      "/api/rest/v1/sms/send",
      "send",
      emptySchema,
      async () => client.getSendExample()
    ),
    defineTool(
      "send_sms",
      "Sends a single message; recipientNumber and message are required.",
      "POST",
      "/api/rest/v1/sms/send",
      "send",
      bodySchema,
      async (parsed) => client.sendSms(parsed.body as never)
    ),
    defineTool(
      "get_send_bulk_example",
      "Returns an example payload for sending multiple messages.",
      "GET",
      "/api/rest/v1/sms/send-bulk",
      "send-bulk",
      emptySchema,
      async () => client.getSendBulkExample()
    ),
    defineTool(
      "send_sms_bulk",
      "Send multiple messages in one transaction.",
      "POST",
      "/api/rest/v1/sms/send-bulk",
      "send-bulk",
      bodySchema,
      async (parsed) => client.sendSmsBulk(parsed.body as never)
    ),
    defineTool(
      "send_url_parameters_get",
      "Send a single message using URL parameters (GET variant).",
      "GET",
      "/api/rest/v1/sms/send-url-parameters",
      "send-url-parameters",
      sendUrlParamsSchema,
      async (parsed) => client.sendUrlParametersGet(parsed)
    ),
    defineTool(
      "send_url_parameters_post",
      "Send a single message using URL parameters (POST variant).",
      "POST",
      "/api/rest/v1/sms/send-url-parameters",
      "send-url-parameters",
      sendUrlParamsSchema,
      async (parsed) => client.sendUrlParametersPost(parsed)
    ),
    defineTool(
      "send_url_get",
      "Send a single message using your unique URL token (GET variant).",
      "GET",
      "/api/rest/v1/sms/send-url/{token}",
      "send-url",
      sendUrlTokenSchema,
      async (parsed) => client.sendUrlGet(parsed)
    ),
    defineTool(
      "send_url_post",
      "Send a single message using your unique URL token (POST variant).",
      "POST",
      "/api/rest/v1/sms/send-url/{token}",
      "send-url",
      sendUrlTokenSchema,
      async (parsed) => client.sendUrlPost(parsed)
    ),
    defineTool(
      "list_templates",
      "Returns all templates.",
      "GET",
      "/api/rest/v1/templates/all",
      "all",
      emptySchema,
      async () => client.listTemplates()
    ),
    defineTool(
      "delete_template",
      "Deletes a template.",
      "DELETE",
      "/api/rest/v1/templates/{templateId}",
      "delete",
      z.object({ templateId: intIdParam }).strict(),
      async (parsed) => client.deleteTemplate(parsed.templateId)
    ),
    defineTool(
      "get_template",
      "Returns details for a single template.",
      "GET",
      "/api/rest/v1/templates/{templateId}",
      "get",
      z.object({ templateId: intIdParam }).strict(),
      async (parsed) => client.getTemplate(parsed.templateId)
    ),
    defineTool(
      "list_voice_messages",
      "Returns all voice messages with optional filtering and paging.",
      "GET",
      "/api/rest/v1/voice/all",
      "all",
      voiceMessagesSchema,
      async (parsed) => client.listVoiceMessages(parsed)
    ),
    defineTool(
      "send_single_audio",
      "Send a single audio voice message to one recipient.",
      "POST",
      "/api/rest/v1/voice/single-audio",
      "single-audio",
      singleAudioSchema,
      async (parsed) => {
        const { file, ...rest } = parsed;
        return client.sendSingleAudio({ ...rest, file: new Blob([file], { type: "audio/mpeg" }) });
      }
    ),
    defineTool(
      "send_single_text",
      "Send a single text voice message to one recipient.",
      "POST",
      "/api/rest/v1/voice/single-text",
      "single-text",
      bodySchema,
      async (parsed) => client.sendSingleText(parsed.body as never)
    ),
    defineTool(
      "delete_voice_message",
      "Deletes a voice message.",
      "DELETE",
      "/api/rest/v1/voice/{messageId}",
      "delete",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.deleteVoiceMessage(parsed.messageId)
    ),
    defineTool(
      "get_voice_message",
      "Returns details for a single voice message.",
      "GET",
      "/api/rest/v1/voice/{messageId}",
      "get",
      z.object({ messageId: idParam }).strict(),
      async (parsed) => client.getVoiceMessage(parsed.messageId)
    ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
