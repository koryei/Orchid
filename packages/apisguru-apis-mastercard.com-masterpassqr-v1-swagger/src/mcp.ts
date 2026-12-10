import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestBody } from "./client";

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

/** Semantic MCP server exposing every operation of the Merchant Presented QR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-masterpassqr-v1-swagger";
const SERVER_VERSION = "0.0.1";

/** JSON body accepted by the write operations. */
const jsonBodySchema = z.record(z.string(), z.unknown());

const partnerIdSchema = z.string().min(1).describe("Provider assigned partner id, max length 32-40");

const partnerPathSchema = z.object({ partnerId: partnerIdSchema }).strict();

const transferIdPathSchema = z
  .object({
    partnerId: partnerIdSchema,
    transferId: z.string().min(1).describe("System generated merchant transfer identifier"),
  })
  .strict();

const accountRegPathSchema = z
  .object({
    partnerId: partnerIdSchema,
    accountRegRef: z
      .string()
      .min(1)
      .describe("System generated unique account registration identifier (areg_...)"),
  })
  .strict();

const reversalPathSchema = z
  .object({
    partnerId: partnerIdSchema,
    transferId: z.string().min(1).describe("Valid transfer id"),
    transactionId: z.string().min(1).describe("Valid transaction id"),
  })
  .strict();

const notificationRetrySchema = z
  .object({
    partnerId: partnerIdSchema,
    notificationRequest: jsonBodySchema.describe("Notification request payload to simulate"),
  })
  .strict();

const registrationWriteSchema = accountRegPathSchema
  .extend({
    accountUri: z.string().min(1).describe("Direct account reference, URI scheme must be pan"),
    notificationPartnerId: z
      .string()
      .min(1)
      .describe("Service provider partner id being registered to receive notifications"),
  })
  .strict();

const digitalAccountSchema = z
  .object({
    partnerId: partnerIdSchema,
    reference: z.string().min(6).max(40).describe("Unique reference for the partner, 6-40 chars"),
    accountUri: z.string().min(1).describe("Account URI, scheme must be raw"),
    accountType: z
      .string()
      .min(1)
      .describe("CREDIT, DEBIT, PREPAID, DEPOSIT_ACCOUNT, MOBILE_MONEY_ACCOUNT or CASH"),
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
      name: "create_merchant_transfer",
      description:
        "Initiate a Mastercard Merchant Presented QR purchase: funds the consumer account and pays the merchant (POST /send/#env/v1/partners/{partnerId}/merchant/transfer).",
      method: "POST",
      path: "/send/#env/v1/partners/{partnerId}/merchant/transfer",
      operationId: "createMerchantTransfer",
      inputSchema: partnerPathSchema.extend({ merchantTransfer: jsonBodySchema }).strict(),
      handler: (input) =>
        run(
          partnerPathSchema.extend({ merchantTransfer: jsonBodySchema }).strict(),
          input,
          async (parsed) =>
            client.createMerchantTransfer(parsed.partnerId, {
              merchant_transfer: parsed.merchantTransfer,
            })
        ),
    },
    {
      name: "get_merchant_transfer_by_ref",
      description:
        "Retrieve the Transfer resource associated with a transfer_reference value (GET /send/#env/v1/partners/{partnerId}/merchant/transfers).",
      method: "GET",
      path: "/send/#env/v1/partners/{partnerId}/merchant/transfers",
      operationId: "getMerchantTransferByRef",
      inputSchema: partnerPathSchema
        .extend({
          ref: z
            .string()
            .min(6)
            .max(40)
            .describe("Client specified transfer reference, 6-40 chars: alphanumeric and * , - . _ ~"),
        })
        .strict(),
      handler: (input) =>
        run(
          partnerPathSchema.extend({ ref: z.string().min(6).max(40) }).strict(),
          input,
          async (parsed) => client.getMerchantTransferByRef(parsed.partnerId, parsed.ref)
        ),
    },
    {
      name: "create_merchant_payment",
      description:
        "Push funds to a merchant account for a Merchant Presented QR purchase (POST /send/#env/v1/partners/{partnerId}/merchant/transfers/payment).",
      method: "POST",
      path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/payment",
      operationId: "createMerchantPayment",
      inputSchema: partnerPathSchema.extend({ merchantPaymentTransfer: jsonBodySchema }).strict(),
      handler: (input) =>
        run(
          partnerPathSchema.extend({ merchantPaymentTransfer: jsonBodySchema }).strict(),
          input,
          async (parsed) =>
            client.createMerchantPayment(parsed.partnerId, {
              merchant_payment_transfer: parsed.merchantPaymentTransfer,
            })
        ),
    },
    {
      name: "create_merchant_refund",
      description:
        "Push funds from a merchant account back to the customer account (POST /send/#env/v1/partners/{partnerId}/merchant/transfers/refund).",
      method: "POST",
      path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/refund",
      operationId: "createMerchantRefund",
      inputSchema: partnerPathSchema.extend({ merchantRefundTransfer: jsonBodySchema }).strict(),
      handler: (input) =>
        run(
          partnerPathSchema.extend({ merchantRefundTransfer: jsonBodySchema }).strict(),
          input,
          async (parsed) =>
            client.createMerchantRefund(parsed.partnerId, {
              merchant_refund_transfer: parsed.merchantRefundTransfer,
            })
        ),
    },
    {
      name: "get_merchant_transfer_by_id",
      description:
        "Retrieve the Transfer resource associated with a transfer id (GET /send/#env/v1/partners/{partnerId}/merchant/transfers/{transferId}).",
      method: "GET",
      path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/{transferId}",
      operationId: "getMerchantTransferById",
      inputSchema: transferIdPathSchema,
      handler: (input) =>
        run(transferIdPathSchema, input, async (parsed) =>
          client.getMerchantTransferById(parsed.partnerId, parsed.transferId)
        ),
    },
    {
      name: "create_funding_reversal",
      description:
        "Reverse a funding transaction within 30 minutes when the payment cannot complete (POST /send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals).",
      method: "POST",
      path: "/send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals",
      operationId: "createFundingReversal",
      inputSchema: reversalPathSchema.extend({ fundingReversal: jsonBodySchema }).strict(),
      handler: (input) =>
        run(
          reversalPathSchema.extend({ fundingReversal: jsonBodySchema }).strict(),
          input,
          async (parsed) =>
            client.createFundingReversal(
              parsed.partnerId,
              parsed.transferId,
              parsed.transactionId,
              { funding_reversal: parsed.fundingReversal }
            )
        ),
    },
    {
      name: "send_notification_payment_retry",
      description:
        "Simulate a Merchant Presented QR payment notification to the registered URL endpoint (POST /send/v1/partners/{partnerId}/events/generate/payment).",
      method: "POST",
      path: "/send/v1/partners/{partnerId}/events/generate/payment",
      operationId: "sendNotificationPaymentRetry",
      inputSchema: notificationRetrySchema,
      handler: (input) =>
        run(notificationRetrySchema, input, async (parsed) =>
          client.sendNotificationPaymentRetry(parsed.partnerId, {
            notification_request: parsed.notificationRequest,
          })
        ),
    },
    {
      name: "send_notification_refund_retry",
      description:
        "Simulate a Merchant Presented QR refund notification to the registered URL endpoint (POST /send/v1/partners/{partnerId}/events/generate/refund).",
      method: "POST",
      path: "/send/v1/partners/{partnerId}/events/generate/refund",
      operationId: "sendNotificationRefundRetry",
      inputSchema: notificationRetrySchema,
      handler: (input) =>
        run(notificationRetrySchema, input, async (parsed) =>
          client.sendNotificationRefundRetry(parsed.partnerId, {
            notification_request: parsed.notificationRequest,
          })
        ),
    },
    {
      name: "create_transfer_notification_registration",
      description:
        "Register a PAN and service provider to receive inbound Merchant Refund or Payment notifications (POST /send/v1/partners/{partnerId}/notification-registries).",
      method: "POST",
      path: "/send/v1/partners/{partnerId}/notification-registries",
      operationId: "createTransferNotificationRegistration",
      inputSchema: partnerPathSchema
        .extend({
          accountUri: z.string().min(1).describe("Direct account reference, URI scheme must be pan"),
          notificationPartnerId: z
            .string()
            .min(1)
            .describe("Service provider partner id being registered to receive notifications"),
        })
        .strict(),
      handler: (input) =>
        run(
          partnerPathSchema
            .extend({ accountUri: z.string().min(1), notificationPartnerId: z.string().min(1) })
            .strict(),
          input,
          async (parsed) =>
            client.createTransferNotificationRegistration(parsed.partnerId, {
              accountregistration: {
                account_uri: parsed.accountUri,
                notification_partner_id: parsed.notificationPartnerId,
              },
            })
        ),
    },
    {
      name: "delete_transfer_notification_registration",
      description:
        "Delete a registered PAN for notifications (DELETE /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}).",
      method: "DELETE",
      path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
      operationId: "deleteTransferNotificationRegistration",
      inputSchema: accountRegPathSchema,
      handler: (input) =>
        run(accountRegPathSchema, input, async (parsed) =>
          client.deleteTransferNotificationRegistration(parsed.partnerId, parsed.accountRegRef)
        ),
    },
    {
      name: "get_transfer_notification_registration",
      description:
        "Retrieve the service provider information for a registered PAN (GET /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}).",
      method: "GET",
      path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
      operationId: "NotificationRegistrationAPIReadBy",
      inputSchema: accountRegPathSchema,
      handler: (input) =>
        run(accountRegPathSchema, input, async (parsed) =>
          client.getTransferNotificationRegistration(parsed.partnerId, parsed.accountRegRef)
        ),
    },
    {
      name: "update_transfer_notification_registration",
      description:
        "Update the notification service provider for a registered PAN (PUT /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}).",
      method: "PUT",
      path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
      operationId: "NotificationRegistrationAPIUpdate",
      inputSchema: registrationWriteSchema,
      handler: (input) =>
        run(registrationWriteSchema, input, async (parsed) =>
          client.updateTransferNotificationRegistration(parsed.partnerId, parsed.accountRegRef, {
            accountregistration: {
              account_uri: parsed.accountUri,
              notification_partner_id: parsed.notificationPartnerId,
            },
          })
        ),
    },
    {
      name: "create_funding",
      description:
        "Pull money from the sender's card into the transaction originator account (POST /send/v1/partners/{partnerId}/transfers/funding).",
      method: "POST",
      path: "/send/v1/partners/{partnerId}/transfers/funding",
      operationId: "createFunding",
      inputSchema: partnerPathSchema.extend({ fundingTransfer: jsonBodySchema }).strict(),
      handler: (input) =>
        run(
          partnerPathSchema.extend({ fundingTransfer: jsonBodySchema }).strict(),
          input,
          async (parsed) =>
            client.createFunding(parsed.partnerId, { funding_transfer: parsed.fundingTransfer })
        ),
    },
    {
      name: "create_digital_account_reference_number",
      description:
        "Create a digital account reference number from Incontrol (POST /send/v1/{partnerId}/digital-account).",
      method: "POST",
      path: "/send/v1/{partnerId}/digital-account",
      operationId: "createDigitalAccntRefNum",
      inputSchema: digitalAccountSchema,
      handler: (input) =>
        run(digitalAccountSchema, input, async (parsed) =>
          client.createDigitalAccountReferenceNumber(parsed.partnerId, {
            digital_account: {
              reference: parsed.reference,
              account_uri: parsed.accountUri,
              account_type: parsed.accountType,
            },
          })
        ),
    },
    {
      name: "retrieve_digital_account_reference_number_list",
      description:
        "Retrieve a digital account reference list from Incontrol (POST /send/v1/{partnerId}/digital-account/search).",
      method: "POST",
      path: "/send/v1/{partnerId}/digital-account/search",
      operationId: "retrieveDigitalAccntRefNumList",
      inputSchema: digitalAccountSchema,
      handler: (input) =>
        run(digitalAccountSchema, input, async (parsed) =>
          client.searchDigitalAccountReferenceNumbers(parsed.partnerId, {
            digital_account: {
              reference: parsed.reference,
              account_uri: parsed.accountUri,
              account_type: parsed.accountType,
            },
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

/** Raw XML body helper for the operations documented with XML-only payloads. */
export function xmlBody(document: string): RequestBody {
  return document;
}

export type { ClientOptions, RequestBody };
