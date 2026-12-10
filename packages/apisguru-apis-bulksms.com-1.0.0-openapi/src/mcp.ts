import { z } from "zod";
import {
  BulkSmsClient,
  type BlockedNumber,
  type ClientOptions,
  type Message,
  type PreSignInfo,
  type Profile,
  type Webhook,
} from "./client.js";

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly execute: (client: BulkSmsClient, input: unknown) => Promise<unknown>;
}

interface TypedToolSpec<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly execute: (client: BulkSmsClient, input: TInput) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(spec: TypedToolSpec<TInput, TOutput>): ToolSpec {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema as unknown as z.ZodType<unknown>,
    execute: (client: BulkSmsClient, input: unknown): Promise<unknown> =>
      spec.execute(client, input as TInput),
  };
}

const RecipientSchema = z
  .object({
    type: z.enum(["INTERNATIONAL", "GROUP"]).optional().describe("Kind of recipient. Defaults to INTERNATIONAL."),
    address: z.string().min(1).optional().describe("Phone number of the recipient, required for INTERNATIONAL."),
    fields: z.array(z.string()).optional().describe("Values for the body template fields."),
    id: z.string().min(1).optional().describe("Phonebook group id, used when type is GROUP."),
    name: z.string().min(1).optional().describe("Phonebook group name, used when type is GROUP."),
  })
  .strict();

const SubmissionEntrySchema = z
  .object({
    to: z
      .union([z.string().min(1), RecipientSchema, z.array(z.union([z.string().min(1), RecipientSchema])).min(1)])
      .describe("One or more recipients, either as phone numbers or structured recipient objects."),
    body: z.string().describe("The message content, may contain {F0#####} style templates."),
    encoding: z.enum(["TEXT", "UNICODE", "BINARY"]).optional().describe("Encoding of the message body."),
    from: z
      .union([
        z.string().min(1),
        z
          .object({
            type: z.enum(["INTERNATIONAL", "ALPHANUMERIC", "SHORTCODE", "REPLIABLE"]),
            address: z.string().min(1).optional(),
          })
          .strict(),
      ])
      .optional()
      .describe("Sender id, either a plain string or a structured object."),
    deliveryReports: z.enum(["ALL", "ERRORS", "NONE"]).optional().describe("Delivery report level to request."),
    messageClass: z.enum(["FLASH_SMS", "ME_SPECIFIC", "SIM_SPECIFIC", "TE_SPECIFIC"]).optional(),
    protocolId: z.string().optional().describe("TP-PID mnemonic or numeric value."),
    routingGroup: z.enum(["ECONOMY", "STANDARD", "PREMIUM"]).optional(),
    longMessageMaxParts: z.number().int().positive().optional().describe("Maximum parts of a concatenated SMS."),
    userSuppliedId: z.string().max(20).optional().describe("Your correlation id, at most 20 characters."),
  })
  .strict();

const WebhookEntrySchema = z
  .object({
    name: z.string().min(1).describe("Unique text identifier for the webhook."),
    url: z.string().url().describe("Callable http(s) location of the webhook."),
    triggerScope: z.enum(["SENT", "RECEIVED"]).describe("Which messages trigger the webhook."),
    active: z.boolean().optional().describe("Whether the webhook is invoked. Defaults to true."),
    onWebApp: z.boolean().optional().describe("Whether the webhook is visible in the Web App."),
    invokeOption: z.enum(["ONE", "MANY"]).optional().describe("Batch size of the webhook invocation."),
    contactEmailAddress: z.string().email().optional().describe("Email address notified about webhook problems."),
  })
  .strict();

const ListBlockedNumbersInput = z
  .object({
    minId: z.number().int().min(0).optional().describe("Return records whose id is greater or equal to this value."),
    limit: z.number().int().min(1).max(10000).optional().describe("Maximum records to return, capped at 10000."),
  })
  .strict();

const CreateBlockedNumberInput = z
  .object({
    phoneNumbers: z.array(z.string().min(1)).min(1).max(1000).describe("Numbers to block, at most 1000 items."),
  })
  .strict();

const TransferCreditsInput = z
  .object({
    toUsername: z.string().min(1).describe("Username of the receiving account."),
    toUserId: z.number().int().positive().describe("Numeric user id of the receiving account."),
    credits: z.number().positive().describe("Amount of credits to transfer."),
    commentOnFrom: z.string().max(100).optional().describe("Note shown on your credit history."),
    commentOnTo: z.string().max(100).optional().describe("Note shown on the recipient credit history."),
  })
  .strict();

const ListMessagesInput = z
  .object({
    limit: z.number().optional().describe("Maximum number of messages to return, default 1000."),
    filter: z.string().optional().describe("URL encoded filter clauses joined with &, for example type=SENT."),
    sortOrder: z.enum(["ASCENDING"]).optional().describe("ASCENDING returns the oldest messages first."),
  })
  .strict();

const SendMessagesInput = z
  .object({
    entries: z.array(SubmissionEntrySchema).min(1).describe("The submissions to send."),
    deduplicationId: z.number().int().optional().describe("Safeguards against sending the same batch twice."),
    autoUnicode: z.boolean().optional().describe("Automatically switch to UNICODE for non GSM 03.38 text."),
    scheduleDate: z.string().optional().describe("ISO-8601 date-time at which the messages are sent."),
    scheduleDescription: z.string().optional().describe("Note stored with a scheduled submission."),
  })
  .strict();

const SendSimpleMessageInput = z
  .object({
    to: z.string().min(1).describe("Phone number of the recipient."),
    body: z.string().min(1).describe("Text of the message."),
    deduplicationId: z.number().int().optional().describe("Safeguards against sending the same message twice."),
  })
  .strict();

const MessageIdInput = z
  .object({
    id: z.string().min(1).describe("The id of the message."),
  })
  .strict();

const EmptyInput = z.object({}).strict();

const PreSignAttachmentInput = z
  .object({
    fileExtension: z.string().min(1).optional().describe("Extension of the file, usually tied to the media type."),
    mediaType: z.string().min(1).optional().describe("Media type of the file, for example application/pdf."),
  })
  .strict();

const WebhookIdInput = z
  .object({
    id: z.string().min(1).describe("The id of the webhook."),
  })
  .strict();

const UpdateWebhookInput = z
  .object({
    id: z.string().min(1).describe("The id of the webhook."),
    entry: WebhookEntrySchema.describe("The new property values for the webhook."),
  })
  .strict();

type ListBlockedNumbersInput = z.infer<typeof ListBlockedNumbersInput>;
type CreateBlockedNumberInput = z.infer<typeof CreateBlockedNumberInput>;
type TransferCreditsInput = z.infer<typeof TransferCreditsInput>;
type ListMessagesInput = z.infer<typeof ListMessagesInput>;
type SendMessagesInput = z.infer<typeof SendMessagesInput>;
type SendSimpleMessageInput = z.infer<typeof SendSimpleMessageInput>;
type MessageIdInput = z.infer<typeof MessageIdInput>;
type PreSignAttachmentInput = z.infer<typeof PreSignAttachmentInput>;
type WebhookIdInput = z.infer<typeof WebhookIdInput>;
type UpdateWebhookInput = z.infer<typeof UpdateWebhookInput>;
type WebhookEntryInput = z.infer<typeof WebhookEntrySchema>;
type EmptyInput = z.infer<typeof EmptyInput>;

const TOOL_SPECS: readonly ToolSpec[] = [
  defineTool<ListBlockedNumbersInput, BlockedNumber[]>({
    name: "list_blocked_numbers",
    description: "List the phone numbers your account is not permitted to message.",
    method: "GET",
    path: "/blocked-numbers",
    operationId: "listBlockedNumbers",
    inputSchema: ListBlockedNumbersInput,
    execute: (client, input) => client.listBlockedNumbers(input),
  }),
  defineTool<CreateBlockedNumberInput, void>({
    name: "create_blocked_number",
    description: "Block one or more phone numbers so messages to them are rejected.",
    method: "POST",
    path: "/blocked-numbers",
    operationId: "createBlockedNumber",
    inputSchema: CreateBlockedNumberInput,
    execute: (client, input) => client.createBlockedNumber(input.phoneNumbers),
  }),
  defineTool<TransferCreditsInput, void>({
    name: "transfer_credits",
    description: "Transfer credits from your account to another enabled account in the same currency.",
    method: "POST",
    path: "/credit/transfer",
    operationId: "transferCredits",
    inputSchema: TransferCreditsInput,
    execute: (client, input) => client.transferCredits(input),
  }),
  defineTool<ListMessagesInput, Message[]>({
    name: "list_messages",
    description: "Retrieve the messages you have sent or received, optionally filtered and sorted.",
    method: "GET",
    path: "/messages",
    operationId: "listMessages",
    inputSchema: ListMessagesInput,
    execute: (client, input) => client.listMessages(input),
  }),
  defineTool<SendMessagesInput, Message[]>({
    name: "send_messages",
    description: "Submit one or more SMS messages for delivery, optionally scheduled or auto-unicode.",
    method: "POST",
    path: "/messages",
    operationId: "sendMessages",
    inputSchema: SendMessagesInput,
    execute: (client, input) =>
      client.sendMessages(input.entries, {
        deduplicationId: input.deduplicationId,
        autoUnicode: input.autoUnicode,
        scheduleDate: input.scheduleDate,
        scheduleDescription: input.scheduleDescription,
      }),
  }),
  defineTool<SendSimpleMessageInput, Message[]>({
    name: "send_simple_message",
    description: "Send a single message through the simple GET interface.",
    method: "GET",
    path: "/messages/send",
    operationId: "sendSimpleMessage",
    inputSchema: SendSimpleMessageInput,
    execute: (client, input) => client.sendSimpleMessage(input),
  }),
  defineTool<MessageIdInput, Message>({
    name: "get_message",
    description: "Fetch the detail of one message by id.",
    method: "GET",
    path: "/messages/{id}",
    operationId: "getMessage",
    inputSchema: MessageIdInput,
    execute: (client, input) => client.getMessage(input.id),
  }),
  defineTool<MessageIdInput, Message[]>({
    name: "list_related_received_messages",
    description: "List the received replies related to a sent message id.",
    method: "GET",
    path: "/messages/{id}/relatedReceivedMessages",
    operationId: "listRelatedReceivedMessages",
    inputSchema: MessageIdInput,
    execute: (client, input) => client.listRelatedReceivedMessages(input.id),
  }),
  defineTool<EmptyInput, Profile>({
    name: "get_profile",
    description: "Read the profile, credits and quota of the authenticated account.",
    method: "GET",
    path: "/profile",
    operationId: "getProfile",
    inputSchema: EmptyInput,
    execute: (client) => client.getProfile(),
  }),
  defineTool<PreSignAttachmentInput, PreSignInfo>({
    name: "pre_sign_attachment",
    description: "Request a pre-signed URL and headers to upload an SMS attachment.",
    method: "POST",
    path: "/rmm/pre-sign-attachment",
    operationId: "preSignAttachment",
    inputSchema: PreSignAttachmentInput,
    execute: (client, input) => client.preSignAttachment(input),
  }),
  defineTool<EmptyInput, Webhook[]>({
    name: "list_webhooks",
    description: "List the webhooks registered on your account.",
    method: "GET",
    path: "/webhooks",
    operationId: "listWebhooks",
    inputSchema: EmptyInput,
    execute: (client) => client.listWebhooks(),
  }),
  defineTool<WebhookEntryInput, Webhook>({
    name: "create_webhook",
    description: "Register a webhook that BulkSMS invokes when messages are sent or received.",
    method: "POST",
    path: "/webhooks",
    operationId: "createWebhook",
    inputSchema: WebhookEntrySchema,
    execute: (client, input) => client.createWebhook(input),
  }),
  defineTool<WebhookIdInput, Webhook>({
    name: "get_webhook",
    description: "Read the properties of a single webhook.",
    method: "GET",
    path: "/webhooks/{id}",
    operationId: "getWebhook",
    inputSchema: WebhookIdInput,
    execute: (client, input) => client.getWebhook(input.id),
  }),
  defineTool<UpdateWebhookInput, Webhook>({
    name: "update_webhook",
    description: "Update the properties of an existing webhook.",
    method: "POST",
    path: "/webhooks/{id}",
    operationId: "updateWebhook",
    inputSchema: UpdateWebhookInput,
    execute: (client, input) => client.updateWebhook(input.id, input.entry),
  }),
  defineTool<WebhookIdInput, void>({
    name: "delete_webhook",
    description: "Delete a webhook by id.",
    method: "DELETE",
    path: "/webhooks/{id}",
    operationId: "deleteWebhook",
    inputSchema: WebhookIdInput,
    execute: (client, input) => client.deleteWebhook(input.id),
  }),
];

export function createTools(options: ClientOptions = {}): readonly McpTool<unknown, unknown>[] {
  return TOOL_SPECS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      return spec.execute(new BulkSmsClient(options), parsed);
    },
  }));
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
