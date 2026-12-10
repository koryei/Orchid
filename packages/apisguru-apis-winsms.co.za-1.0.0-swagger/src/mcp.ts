import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreditBalanceResponse,
  type CreditTransferResponse,
  type DeleteScheduledResponse,
  type IncomingMessageResponse,
  type MessageStatusResponse,
  type MultiMessageResponse,
  type NewMessageResponse,
  type OptoutMessageResponse,
  type ScheduledMessageResponse,
  type ShortcodeMessageResponse,
  type SubAccountsResponse,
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

/** Semantic MCP server exposing every operation of the WinSMS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-winsms.co.za-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const offsetSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Number of items to skip before returning results (default 0)");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Number of items to return, 1-1000 (default 100)");

const pageInputSchema = z.object({ offset: offsetSchema, limit: limitSchema }).strict();

const emptyInputSchema = z.object({}).strict();

const apiIdsSchema = z
  .array(z.number().int().positive().describe("WinSMS API message id"))
  .min(1)
  .max(1000)
  .describe("Array of WinSMS API message ids, 1-1000 entries");

const statusIdsInputSchema = z
  .object({ apiIds: apiIdsSchema.describe("API ids returned by the send endpoint") })
  .strict();

const deleteIdsInputSchema = z
  .object({ apiIds: apiIdsSchema.describe("API ids of scheduled messages to delete") })
  .strict();

const recipientSchema = z
  .object({
    mobileNumber: z
      .string()
      .min(4)
      .max(20)
      .describe("Recipient mobile number in international E164 format without the plus"),
    clientMessageId: z
      .string()
      .max(100)
      .optional()
      .describe("Optional caller-side id echoed back in the response"),
  })
  .strict();

const messageFields = {
  message: z.string().min(1).max(918).describe("The SMS text to be sent"),
  recipients: z.array(recipientSchema).min(1).max(1000).describe("Message recipients"),
  maxSegments: z
    .number()
    .int()
    .min(1)
    .max(6)
    .optional()
    .describe("Maximum GSM encoded segment count, 1-6 (default 1)"),
  scheduledTime: z
    .string()
    .regex(/^\d{12}$/)
    .optional()
    .describe("Optional delivery date/time as YYYYMMDDHHmm"),
};

const sendInputSchema = z.object(messageFields).strict();

const batchInputSchema = z
  .object({ messages: z.array(z.object(messageFields).strict()).min(1).max(1000) })
  .strict();

const transferInputSchema = z
  .object({
    sendingAccountNumber: z.number().int().positive().describe("Account credits are taken from"),
    receivingAccountNumber: z.number().int().positive().describe("Account credits are added to"),
    transferQuantity: z.number().int().positive().describe("Number of credits to transfer"),
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_credit_balance",
      description:
        "Read the remaining WinSMS credit balance for the authenticated account (GET /credits/balance).",
      method: "GET",
      path: "/credits/balance",
      operationId: "getCreditBalance",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<CreditBalanceResponse> =>
          client.getCreditBalance()
        ),
    },
    {
      name: "transfer_credits",
      description:
        "Move credits between a main account and sub accounts, or between sub accounts (POST /credits/transfer).",
      method: "POST",
      path: "/credits/transfer",
      operationId: "transferCredits",
      inputSchema: transferInputSchema,
      handler: (input) =>
        run(transferInputSchema, input, async (parsed): Promise<CreditTransferResponse> =>
          client.transferCredits({
            sendingAccountNumber: parsed.sendingAccountNumber,
            receivingAccountNumber: parsed.receivingAccountNumber,
            transferQuantity: parsed.transferQuantity,
          })
        ),
    },
    {
      name: "get_shortcode_messages",
      description:
        "List incoming short/long code messages received by the account, paginated by offset and limit (GET /shortcode/incoming).",
      method: "GET",
      path: "/shortcode/incoming",
      operationId: "getShortCodeMessages",
      inputSchema: pageInputSchema,
      handler: (input) =>
        run(pageInputSchema, input, async (parsed): Promise<ShortcodeMessageResponse> =>
          client.getShortCodeMessages({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "get_incoming_messages",
      description:
        "List incoming SMS messages received by the account, paginated by offset and limit (GET /sms/incoming).",
      method: "GET",
      path: "/sms/incoming",
      operationId: "getIncomingMessages",
      inputSchema: pageInputSchema,
      handler: (input) =>
        run(pageInputSchema, input, async (parsed): Promise<IncomingMessageResponse> =>
          client.getIncomingMessages({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "get_optout_messages",
      description:
        "List opt-out messages and manually added opt-out numbers for the account (GET /sms/incoming/optout).",
      method: "GET",
      path: "/sms/incoming/optout",
      operationId: "getOptoutMessages",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<OptoutMessageResponse> =>
          client.getOptoutMessages()
        ),
    },
    {
      name: "send_sms",
      description:
        "Submit one SMS message to up to 1000 recipients with optional scheduling (POST /sms/outgoing/send).",
      method: "POST",
      path: "/sms/outgoing/send",
      operationId: "smsSend",
      inputSchema: sendInputSchema,
      handler: (input) =>
        run(sendInputSchema, input, async (parsed): Promise<NewMessageResponse> =>
          client.smsSend({
            message: parsed.message,
            recipients: parsed.recipients,
            maxSegments: parsed.maxSegments,
            scheduledTime: parsed.scheduledTime,
          })
        ),
    },
    {
      name: "send_sms_batch",
      description:
        "Submit multiple different SMS messages to multiple recipients, up to 1000 recipients overall (POST /sms/outgoing/sendmulti).",
      method: "POST",
      path: "/sms/outgoing/sendmulti",
      operationId: "smsSendBatch",
      inputSchema: batchInputSchema,
      handler: (input) =>
        run(batchInputSchema, input, async (parsed): Promise<MultiMessageResponse> =>
          client.smsSendBatch({
            messages: parsed.messages.map((entry) => ({
              message: entry.message,
              recipients: entry.recipients,
              maxSegments: entry.maxSegments,
              scheduledTime: entry.scheduledTime,
            })),
          })
        ),
    },
    {
      name: "get_message_statuses",
      description:
        "Look up delivery statuses for previously submitted API message ids (POST /sms/outgoing/status).",
      method: "POST",
      path: "/sms/outgoing/status",
      operationId: "smsStatus",
      inputSchema: statusIdsInputSchema,
      handler: (input) =>
        run(statusIdsInputSchema, input, async (parsed): Promise<MessageStatusResponse> =>
          client.smsStatus([...parsed.apiIds])
        ),
    },
    {
      name: "get_scheduled_messages",
      description:
        "List scheduled SMS messages that have not yet been sent, paginated by offset and limit (GET /sms/scheduled).",
      method: "GET",
      path: "/sms/scheduled",
      operationId: "getScheduledMessages",
      inputSchema: pageInputSchema,
      handler: (input) =>
        run(pageInputSchema, input, async (parsed): Promise<ScheduledMessageResponse> =>
          client.getScheduledMessages({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "delete_scheduled_messages",
      description:
        "Delete scheduled messages that were not yet sent and refund their credits (POST /sms/scheduled/delete).",
      method: "POST",
      path: "/sms/scheduled/delete",
      operationId: "deleteScheduledMessages",
      inputSchema: deleteIdsInputSchema,
      handler: (input) =>
        run(deleteIdsInputSchema, input, async (parsed): Promise<DeleteScheduledResponse> =>
          client.deleteScheduledMessages([...parsed.apiIds])
        ),
    },
    {
      name: "get_sub_accounts",
      description:
        "List every sub account owned by the main account with balances and contact names (GET /subaccounts).",
      method: "GET",
      path: "/subaccounts",
      operationId: "getSubAccounts",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<SubAccountsResponse> =>
          client.getSubAccounts()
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
