import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MessagesQuery,
  type PagedQuery,
} from "./client";
import type {
  MessageInput,
  MessageTagsInput,
  MessagesReportInput,
  TrialNumbersInput,
  VirtualNumberInput,
} from "./_body";

export type {
  JsonBody,
  MessageInput,
  MessageTagsInput,
  MessagesReportInput,
  Multimedia,
  MultimediaGet,
  TrialNumbersInput,
  VirtualNumberInput,
} from "./_body";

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

/** Semantic MCP server exposing every operation of the Telstra Messaging API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-telstra.com-3.x-openapi";
const SERVER_VERSION = "3.0.0";

const messageIdSchema = z.string().min(1).describe("UUID identifying the message");
const virtualNumberSchema = z
  .string()
  .min(10)
  .max(10)
  .describe("10-digit Virtual Number in national format, e.g. 0412345678");

const limitSchema = z.number().int().min(1).max(50).optional().describe("Page size, at most 50");
const offsetSchema = z.number().int().min(0).max(999999).optional().describe("Page offset");

const multimediaSchema = z
  .object({
    type: z.string().min(1).describe("Media type, e.g. image/PNG"),
    fileName: z.string().min(1).describe("Name of the multimedia file"),
    payload: z.string().min(1).describe("Base64 encoded file content"),
  })
  .strict();

const messageBodySchema = z
  .object({
    to: z
      .union([z.string().min(5).max(16), z.array(z.string().min(5).max(16)).min(1).max(500)])
      .describe("Recipient mobile number or list of recipients"),
    from: z
      .string()
      .min(1)
      .max(13)
      .describe("Virtual Number, privateNumber or senderName shown to the recipient"),
    messageContent: z.string().min(1).max(1600).optional().describe("SMS body"),
    multimedia: z.array(multimediaSchema).min(1).max(5).optional().describe("MMS attachments"),
    deliveryNotification: z.boolean().optional().describe("Ask for delivery notifications"),
    retryTimeout: z.number().int().min(1).max(1440).optional().describe("Retry window in minutes"),
    scheduleSend: z.string().min(10).max(24).optional().describe("ISO date-time to queue at"),
    statusCallbackUrl: z.string().optional().describe("URL notified on status changes"),
    tags: z.array(z.string().min(1).max(64)).min(1).max(10).optional().describe("Message tags"),
  })
  .strict();

const trialNumbersSchema = z
  .object({
    freeTrialNumbers: z
      .union([z.string().min(10).max(10), z.array(z.string().min(10).max(10)).min(1).max(10)])
      .describe("Mobile number or list of numbers to register for the Free Trial"),
  })
  .strict();

const messageTagsSchema = z
  .object({
    tags: z.array(z.string().min(1).max(64)).max(10).describe("Replacement tag list"),
  })
  .strict();

const virtualNumberBodySchema = z
  .object({
    replyCallbackUrl: z.string().optional().describe("URL that receives replies"),
    tags: z.array(z.string().min(1).max(64)).min(1).max(10).optional().describe("Number tags"),
  })
  .strict();

const messagesReportSchema = z
  .object({
    startDate: z.string().min(10).max(10).describe("Inclusive ISO start date (yyyy-mm-dd)"),
    endDate: z.string().min(10).max(10).describe("Inclusive ISO end date (yyyy-mm-dd)"),
    filter: z.string().optional().describe("Filter by tag or number"),
    reportCallbackUrl: z.string().optional().describe("URL notified when the report is ready"),
  })
  .strict();

const messagesListSchema = z
  .object({
    limit: limitSchema,
    offset: offsetSchema,
    direction: z.enum(["outgoing", "incoming"]).optional().describe("Message direction"),
    status: z.enum(["queued", "sent", "delivered", "expired"]).optional().describe("Message status"),
    filter: z.string().optional().describe("Filter by tag or number"),
  })
  .strict();

const numbersListSchema = z
  .object({
    limit: limitSchema,
    offset: offsetSchema,
    filter: z.string().optional().describe("Filter by tag or number"),
  })
  .strict();

const messageIdSchemaOnly = z.object({ messageId: messageIdSchema }).strict();

const messageIdWithBodySchema = z
  .object({ messageId: messageIdSchema, body: messageBodySchema })
  .strict();

const messageIdWithTagsSchema = z
  .object({ messageId: messageIdSchema, body: messageTagsSchema })
  .strict();

const reportIdSchema = z
  .object({ reportId: z.string().min(36).max(36).describe("UUID of the report") })
  .strict();

const virtualNumberSchemaOnly = z.object({ virtualNumber: virtualNumberSchema }).strict();

const virtualNumberWithQuerySchema = z
  .object({ virtualNumber: virtualNumberSchema, limit: limitSchema, offset: offsetSchema })
  .strict();

const virtualNumberWithBodySchema = z
  .object({ virtualNumber: virtualNumberSchema, body: virtualNumberBodySchema })
  .strict();

const sendMessagesSchema = z.object({ body: messageBodySchema }).strict();

const trialNumbersPostSchema = z.object({ body: trialNumbersSchema }).strict();

const messagesReportPostSchema = z.object({ body: messagesReportSchema }).strict();

const assignNumberSchema = z.object({ body: virtualNumberBodySchema }).strict();

const noInputSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function toMessageInput(value: z.infer<typeof messageBodySchema>): MessageInput {
  return {
    to: value.to,
    from: value.from,
    messageContent: value.messageContent,
    multimedia: value.multimedia,
    deliveryNotification: value.deliveryNotification,
    retryTimeout: value.retryTimeout,
    scheduleSend: value.scheduleSend,
    statusCallbackUrl: value.statusCallbackUrl,
    tags: value.tags,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_trial_numbers",
      description: "Fetch the Free Trial Numbers assigned to the account (GET /free-trial-numbers).",
      method: "GET",
      path: "/free-trial-numbers",
      operationId: "getTrialNumbers",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, () => client.getTrialNumbers()),
    },
    {
      name: "create_trial_numbers",
      description: "Register Free Trial Numbers so they can be messaged (POST /free-trial-numbers).",
      method: "POST",
      path: "/free-trial-numbers",
      operationId: "createTrialNumbers",
      inputSchema: trialNumbersPostSchema,
      handler: (input) =>
        run(trialNumbersPostSchema, input, (parsed) =>
          client.createTrialNumbers(parsed.body satisfies TrialNumbersInput)
        ),
    },
    {
      name: "health_check",
      description: "Check the operational status of the messaging service (GET /health-check).",
      method: "GET",
      path: "/health-check",
      operationId: "healthCheck",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, () => client.healthCheck()),
    },
    {
      name: "get_messages",
      description: "Fetch sent/received messages from the last 30 days (GET /messages).",
      method: "GET",
      path: "/messages",
      operationId: "getMessages",
      inputSchema: messagesListSchema,
      handler: (input) =>
        run(messagesListSchema, input, (parsed) => client.getMessages(parsed satisfies MessagesQuery)),
    },
    {
      name: "send_messages",
      description: "Send an SMS/MMS to one or many recipients (POST /messages).",
      method: "POST",
      path: "/messages",
      operationId: "sendMessages",
      inputSchema: sendMessagesSchema,
      handler: (input) =>
        run(sendMessagesSchema, input, (parsed) => client.sendMessages(toMessageInput(parsed.body))),
    },
    {
      name: "delete_message",
      description:
        "Delete a scheduled message that has not been sent (DELETE /messages/{messageId}).",
      method: "DELETE",
      path: "/messages/{messageId}",
      operationId: "deleteMessageById",
      inputSchema: messageIdSchemaOnly,
      handler: (input) =>
        run(messageIdSchemaOnly, input, (parsed) => client.deleteMessageById(parsed.messageId)),
    },
    {
      name: "get_message",
      description: "Fetch one message by its UUID (GET /messages/{messageId}).",
      method: "GET",
      path: "/messages/{messageId}",
      operationId: "getMessageById",
      inputSchema: messageIdSchemaOnly,
      handler: (input) =>
        run(messageIdSchemaOnly, input, (parsed) => client.getMessageById(parsed.messageId)),
    },
    {
      name: "update_message_tags",
      description: "Replace the tags assigned to a message (PATCH /messages/{messageId}).",
      method: "PATCH",
      path: "/messages/{messageId}",
      operationId: "updateMessageTags",
      inputSchema: messageIdWithTagsSchema,
      handler: (input) =>
        run(messageIdWithTagsSchema, input, (parsed) =>
          client.updateMessageTags(parsed.messageId, parsed.body satisfies MessageTagsInput)
        ),
    },
    {
      name: "update_message",
      description: "Update an unsent, scheduled message (PUT /messages/{messageId}).",
      method: "PUT",
      path: "/messages/{messageId}",
      operationId: "updateMessageById",
      inputSchema: messageIdWithBodySchema,
      handler: (input) =>
        run(messageIdWithBodySchema, input, (parsed) =>
          client.updateMessageById(parsed.messageId, toMessageInput(parsed.body))
        ),
    },
    {
      name: "get_reports",
      description: "Fetch every report generated for the account (GET /reports).",
      method: "GET",
      path: "/reports",
      operationId: "getReports",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, () => client.getReports()),
    },
    {
      name: "create_messages_report",
      description: "Queue a CSV report of messages for a date range (POST /reports/messages).",
      method: "POST",
      path: "/reports/messages",
      operationId: "messagesReport",
      inputSchema: messagesReportPostSchema,
      handler: (input) =>
        run(messagesReportPostSchema, input, (parsed) =>
          client.messagesReport(parsed.body satisfies MessagesReportInput)
        ),
    },
    {
      name: "get_report",
      description: "Fetch a report status and download link (GET /reports/{reportId}).",
      method: "GET",
      path: "/reports/{reportId}",
      operationId: "getReport",
      inputSchema: reportIdSchema,
      handler: (input) => run(reportIdSchema, input, (parsed) => client.getReport(parsed.reportId)),
    },
    {
      name: "get_virtual_numbers",
      description: "Fetch all Virtual Numbers assigned to the account (GET /virtual-numbers).",
      method: "GET",
      path: "/virtual-numbers",
      operationId: "getNumbers",
      inputSchema: numbersListSchema,
      handler: (input) =>
        run(numbersListSchema, input, (parsed) => client.getNumbers(parsed satisfies PagedQuery)),
    },
    {
      name: "assign_virtual_number",
      description: "Assign a Virtual Number to the account (POST /virtual-numbers).",
      method: "POST",
      path: "/virtual-numbers",
      operationId: "assignNumber",
      inputSchema: assignNumberSchema,
      handler: (input) =>
        run(assignNumberSchema, input, (parsed) =>
          client.assignNumber(parsed.body satisfies VirtualNumberInput)
        ),
    },
    {
      name: "delete_virtual_number",
      description:
        "Release a Virtual Number from the account (DELETE /virtual-numbers/{virtual-number}).",
      method: "DELETE",
      path: "/virtual-numbers/{virtual-number}",
      operationId: "deleteNumber",
      inputSchema: virtualNumberSchemaOnly,
      handler: (input) =>
        run(virtualNumberSchemaOnly, input, (parsed) => client.deleteNumber(parsed.virtualNumber)),
    },
    {
      name: "get_virtual_number",
      description:
        "Fetch tags, reply callback URL and last use of a number (GET /virtual-numbers/{virtual-number}).",
      method: "GET",
      path: "/virtual-numbers/{virtual-number}",
      operationId: "getVirtualNumber",
      inputSchema: virtualNumberSchemaOnly,
      handler: (input) =>
        run(virtualNumberSchemaOnly, input, (parsed) => client.getVirtualNumber(parsed.virtualNumber)),
    },
    {
      name: "update_virtual_number",
      description:
        "Update tags and reply callback URL of a number (PUT /virtual-numbers/{virtual-number}).",
      method: "PUT",
      path: "/virtual-numbers/{virtual-number}",
      operationId: "updateNumber",
      inputSchema: virtualNumberWithBodySchema,
      handler: (input) =>
        run(virtualNumberWithBodySchema, input, (parsed) =>
          client.updateNumber(parsed.virtualNumber, parsed.body satisfies VirtualNumberInput)
        ),
    },
    {
      name: "get_recipient_optouts",
      description:
        "List numbers that opted out of a Virtual Number (GET /virtual-numbers/{virtual-number}/optouts).",
      method: "GET",
      path: "/virtual-numbers/{virtual-number}/optouts",
      operationId: "getRecipientOptouts",
      inputSchema: virtualNumberWithQuerySchema,
      handler: (input) =>
        run(virtualNumberWithQuerySchema, input, (parsed) =>
          client.getRecipientOptouts(parsed.virtualNumber, {
            limit: parsed.limit,
            offset: parsed.offset,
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

export type { ClientOptions };
