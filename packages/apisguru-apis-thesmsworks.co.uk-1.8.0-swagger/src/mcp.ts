import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchMessage,
  type BatchMessageResponse,
  type CancelledMessageResponse,
  type CreditsResponse,
  type DeletedMessageResponse,
  type ExtendedErrorModel,
  type Message,
  type MessageResponse,
  type Query,
  type ScheduledBatchResponse,
  type ScheduledMessageResponse,
  type ScheduledMessagesResponse,
  type SendMessageResponse,
  type TestResponse,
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

/** Semantic MCP server exposing every operation of The SMS Works API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-thesmsworks.co.uk-1.8.0-swagger";
const SERVER_VERSION = "0.0.1";

const metadataSchema = z
  .object({ key: z.string().optional(), value: z.string().optional() })
  .strict()
  .describe("Key/value pair stored on the message");

const messageSchema = z
  .object({
    content: z.string().min(1).describe("Message body, up to 1280 characters"),
    sender: z.string().min(1).describe("Sender ID, at most 11 alphanumeric characters"),
    destination: z.string().min(1).describe("Recipient telephone number, e.g. 447777777777"),
    deliveryreporturl: z.string().optional().describe("URL to POST delivery reports to"),
    metadata: z.array(metadataSchema).optional().describe("Metadata key/value pairs"),
    responseemail: z.array(z.string()).optional().describe("Email addresses to forward replies to"),
    schedule: z.string().optional().describe("Date-time at which to send the message"),
    tag: z.string().optional().describe("Identifying label, at most 280 characters"),
    ttl: z.number().optional().describe("Minutes before the delivery report is deleted"),
    validity: z.number().min(1).max(2880).optional().describe("Minutes to keep attempting delivery"),
  })
  .strict();

const messageArraySchema = z.array(messageSchema).min(1).describe("One or more messages");

const batchSchema = z
  .object({
    content: z.string().min(1).describe("Message body sent to every recipient"),
    sender: z.string().min(1).describe("Sender ID"),
    destinations: z.array(z.string().min(1)).min(1).describe("Recipient telephone numbers"),
    deliveryreporturl: z.string().optional().describe("URL to POST delivery reports to"),
    schedule: z.string().optional().describe("Date-time at which to send the batch"),
    tag: z.string().optional().describe("Identifying label for the batch"),
    ttl: z.number().optional().describe("Minutes before the delivery report is deleted"),
    validity: z.number().min(1).max(2880).optional().describe("Minutes to keep attempting delivery"),
  })
  .strict();

const querySchema = z
  .object({
    credits: z.number().optional().describe("Credits used on the message"),
    destination: z.string().optional().describe("Recipient phone number"),
    from: z.string().optional().describe("Only messages after this date-time"),
    keyword: z.string().optional().describe("Keyword used in an inbound message"),
    limit: z.number().optional().describe("Maximum number of messages returned"),
    metadata: z.array(metadataSchema).optional().describe("Metadata pairs saved on messages"),
    sender: z.string().optional().describe("Sender of the message"),
    skip: z.number().optional().describe("Results to ignore before returning messages"),
    status: z
      .string()
      .optional()
      .describe("SENT, DELIVERED, EXPIRED, UNDELIVERABLE, REJECTED or INCOMING"),
    to: z.string().optional().describe("Only messages before this date-time"),
    unread: z.boolean().optional().describe("For incoming messages, filter unread (true) or read"),
  })
  .strict();

const idSchema = z.object({}).strict();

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
      name: "send_any_batch",
      description:
        "Sends a collection of unique SMS messages (up to 5000) via POST /batch/any.",
      method: "POST",
      path: "/batch/any",
      operationId: "sendAnyBatch",
      inputSchema: messageArraySchema,
      handler: (input) =>
        run(messageArraySchema, input, async (parsed): Promise<BatchMessageResponse> =>
          client.sendAnyBatch(parsed as Message[])
        ),
    },
    {
      name: "schedule_batch",
      description: "Schedules a batch of SMS messages at a date-time via POST /batch/schedule.",
      method: "POST",
      path: "/batch/schedule",
      operationId: "scheduleBatch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<ScheduledBatchResponse> =>
          client.scheduleBatch(parsed as BatchMessage)
        ),
    },
    {
      name: "send_batch",
      description:
        "Sends a single SMS message to multiple recipients (up to 5000) via POST /batch/send.",
      method: "POST",
      path: "/batch/send",
      operationId: "sendBatch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<BatchMessageResponse> =>
          client.sendBatch(parsed as BatchMessage)
        ),
    },
    {
      name: "get_batch",
      description: "Retrieves all messages in a batch with the given batch ID via GET /batch/{batchid}.",
      method: "GET",
      path: "/batch/{batchid}",
      operationId: "getBatch",
      inputSchema: z.object({ batchid: z.string().min(1).describe("Batch ID") }).strict(),
      handler: (input) =>
        run(
          z.object({ batchid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<MessageResponse[]> => client.getBatch(parsed.batchid)
        ),
    },
    {
      name: "cancel_scheduled_batch",
      description: "Cancels a scheduled SMS batch via DELETE /batches/schedule/{batchid}.",
      method: "DELETE",
      path: "/batches/schedule/{batchid}",
      operationId: "cancelScheduledBatch",
      inputSchema: z.object({ batchid: z.string().min(1).describe("Batch ID") }).strict(),
      handler: (input) =>
        run(
          z.object({ batchid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<CancelledMessageResponse> =>
            client.cancelScheduledBatch(parsed.batchid)
        ),
    },
    {
      name: "get_credits_balance",
      description: "Returns the number of credits currently available via GET /credits/balance.",
      method: "GET",
      path: "/credits/balance",
      operationId: "getCreditsBalance",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (): Promise<CreditsResponse> => client.getCreditsBalance()),
    },
    {
      name: "send_flash_message",
      description: "Sends an SMS flash message that appears on the lock screen via POST /message/flash.",
      method: "POST",
      path: "/message/flash",
      operationId: "sendFlashMessage",
      inputSchema: messageSchema,
      handler: (input) =>
        run(messageSchema, input, async (parsed): Promise<SendMessageResponse> =>
          client.sendFlashMessage(parsed as Message)
        ),
    },
    {
      name: "schedule_message",
      description: "Schedules an SMS message at a date-time via POST /message/schedule.",
      method: "POST",
      path: "/message/schedule",
      operationId: "scheduleMessage",
      inputSchema: messageSchema,
      handler: (input) =>
        run(messageSchema, input, async (parsed): Promise<ScheduledMessageResponse[]> =>
          client.scheduleMessage(parsed as Message)
        ),
    },
    {
      name: "send_message",
      description: "Sends an SMS message via POST /message/send.",
      method: "POST",
      path: "/message/send",
      operationId: "sendMessage",
      inputSchema: messageSchema,
      handler: (input) =>
        run(messageSchema, input, async (parsed): Promise<SendMessageResponse> =>
          client.sendMessage(parsed as Message)
        ),
    },
    {
      name: "query_messages",
      description: "Retrieves up to 1000 messages matching search criteria via POST /messages.",
      method: "POST",
      path: "/messages",
      operationId: "queryMessages",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<MessageResponse[]> =>
          client.queryMessages(parsed as Query)
        ),
    },
    {
      name: "query_failed_messages",
      description: "Gets failed messages matching search criteria via POST /messages/failed.",
      method: "POST",
      path: "/messages/failed",
      operationId: "queryFailedMessages",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<MessageResponse[]> =>
          client.queryFailedMessages(parsed as Query)
        ),
    },
    {
      name: "query_inbox_messages",
      description: "Gets unread incoming messages matching criteria via POST /messages/inbox.",
      method: "POST",
      path: "/messages/inbox",
      operationId: "queryInboxMessages",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<MessageResponse[]> =>
          client.queryInboxMessages(parsed as Query)
        ),
    },
    {
      name: "list_scheduled_messages",
      description:
        "Returns messages scheduled from the account via GET /messages/schedule.",
      method: "GET",
      path: "/messages/schedule",
      operationId: "listScheduledMessages",
      inputSchema: idSchema,
      handler: (input) =>
        run(
          idSchema,
          input,
          async (): Promise<ScheduledMessagesResponse> => client.listScheduledMessages()
        ),
    },
    {
      name: "cancel_scheduled_message",
      description: "Cancels a scheduled SMS message via DELETE /messages/schedule/{messageid}.",
      method: "DELETE",
      path: "/messages/schedule/{messageid}",
      operationId: "cancelScheduledMessage",
      inputSchema: z.object({ messageid: z.string().min(1).describe("Message ID") }).strict(),
      handler: (input) =>
        run(
          z.object({ messageid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<CancelledMessageResponse> =>
            client.cancelScheduledMessage(parsed.messageid)
        ),
    },
    {
      name: "delete_message",
      description: "Deletes the message with the matching message ID via DELETE /messages/{messageid}.",
      method: "DELETE",
      path: "/messages/{messageid}",
      operationId: "deleteMessage",
      inputSchema: z.object({ messageid: z.string().min(1).describe("Message ID") }).strict(),
      handler: (input) =>
        run(
          z.object({ messageid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<DeletedMessageResponse> => client.deleteMessage(parsed.messageid)
        ),
    },
    {
      name: "get_message",
      description: "Retrieves a logged message by message ID via GET /messages/{messageid}.",
      method: "GET",
      path: "/messages/{messageid}",
      operationId: "getMessage",
      inputSchema: z.object({ messageid: z.string().min(1).describe("Message ID") }).strict(),
      handler: (input) =>
        run(
          z.object({ messageid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<MessageResponse> => client.getMessage(parsed.messageid)
        ),
    },
    {
      name: "get_error_sample",
      description:
        "Returns a sample error object for an error code via GET /utils/errors/{errorcode}.",
      method: "GET",
      path: "/utils/errors/{errorcode}",
      operationId: "getErrorSample",
      inputSchema: z.object({ errorcode: z.string().min(1).describe("Error code") }).strict(),
      handler: (input) =>
        run(
          z.object({ errorcode: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<ExtendedErrorModel> => client.getErrorSample(parsed.errorcode)
        ),
    },
    {
      name: "get_customer_id",
      description: "Returns the customer ID to the caller via GET /utils/test.",
      method: "GET",
      path: "/utils/test",
      operationId: "getCustomerId",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (): Promise<TestResponse> => client.getCustomerId()),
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
