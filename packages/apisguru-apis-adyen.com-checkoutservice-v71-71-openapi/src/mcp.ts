/**
 * Semantic MCP server for the Adyen Checkout API v71.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CheckoutClient, type CallOptions, type JsonObject } from "./client.js";

const jsonObjectSchema = z.record(z.unknown());

const callSchema = z
  .object({
    idempotencyKey: z.string().max(64).optional().describe("Value for the Idempotency-Key header (max 64 chars)."),
    headers: z.record(z.string()).optional().describe("Extra HTTP headers merged over the client defaults."),
  })
  .strict()
  .optional()
  .describe("Per-call options such as an idempotency key.");

const pspReferenceSchema = z
  .string()
  .min(1)
  .describe("The pspReference of the payment this request relates to.");

const linkIdSchema = z.string().min(1).describe("Unique identifier of the payment link.");

const bodySchema = (what: string) => jsonObjectSchema.describe(`JSON request body: ${what}`);

/** Minimal structural view of a Zod schema that the MCP runtime relies on. */
export interface McpInputSchema {
  safeParse(input: unknown): { success: true; data: unknown } | { success: false; error: { message: string } };
}

/** A tool exposed by the MCP server. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: McpInputSchema;
  handler: (input: unknown, client?: CheckoutClient) => Promise<unknown>;
}

/** Shared identity fields of a tool definition. */
interface ToolIdentity {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
}

const defaultClient = (client?: CheckoutClient): CheckoutClient => client ?? new CheckoutClient();

const bodyTool = (
  identity: ToolIdentity,
  bodyDescription: string,
  invoke: (client: CheckoutClient, body: JsonObject, call?: CallOptions) => Promise<unknown>
): McpTool => {
  const inputSchema = z.object({ body: bodySchema(bodyDescription), call: callSchema }).strict();
  return {
    ...identity,
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return invoke(defaultClient(client), input.body, input.call);
    },
  };
};

const pspTool = (
  identity: ToolIdentity,
  bodyDescription: string,
  invoke: (client: CheckoutClient, paymentPspReference: string, body: JsonObject, call?: CallOptions) => Promise<unknown>
): McpTool => {
  const inputSchema = z
    .object({ paymentPspReference: pspReferenceSchema, body: bodySchema(bodyDescription), call: callSchema })
    .strict();
  return {
    ...identity,
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return invoke(defaultClient(client), input.paymentPspReference, input.body, input.call);
    },
  };
};

/** Tool for `POST /applePay/sessions`. */
export const applePaySessionsTool = bodyTool(
  {
    name: "checkout_applePaySessions",
    description: "Get an Apple Pay session with the data needed for merchant validation.",
    method: "POST",
    path: "/applePay/sessions",
    operationId: "post-applePay-sessions",
  },
  "ApplePaySessionRequest with domainName, merchantIdentifier and displayName.",
  (client, body, call) => client.getApplePaySession(body, call)
);

/** Tool for `POST /cancels`. */
export const cancelsTool = bodyTool(
  {
    name: "checkout_cancels",
    description: "Cancel an authorised payment that has not yet been captured, using your own reference.",
    method: "POST",
    path: "/cancels",
    operationId: "post-cancels",
  },
  "StandalonePaymentCancelRequest.",
  (client, body, call) => client.cancelAuthorisedPayment(body, call)
);

/** Tool for `POST /cardDetails`. */
export const cardDetailsTool = bodyTool(
  {
    name: "checkout_cardDetails",
    description: "Get the list of card brands identified from the first digits of a card number.",
    method: "POST",
    path: "/cardDetails",
    operationId: "post-cardDetails",
  },
  "CardDetailsRequest with cardNumber and merchantAccount.",
  (client, body, call) => client.cardDetails(body, call)
);

/** Tool for `POST /donations`. */
export const donationsTool = bodyTool(
  {
    name: "checkout_donations",
    description: "Start a donation transaction using a donation token from a payment.",
    method: "POST",
    path: "/donations",
    operationId: "post-donations",
  },
  "DonationPaymentRequest.",
  (client, body, call) => client.donations(body, call)
);

/** Tool for `POST /orders`. */
export const ordersTool = bodyTool(
  {
    name: "checkout_orders",
    description: "Create an order to be used for partial payments.",
    method: "POST",
    path: "/orders",
    operationId: "post-orders",
  },
  "CreateOrderRequest.",
  (client, body, call) => client.orders(body, call)
);

/** Tool for `POST /orders/cancel`. */
export const cancelOrderTool = bodyTool(
  {
    name: "checkout_cancelOrder",
    description: "Cancel an order, rolling back every payment made in it.",
    method: "POST",
    path: "/orders/cancel",
    operationId: "post-orders-cancel",
  },
  "CancelOrderRequest with order data and merchantAccount.",
  (client, body, call) => client.cancelOrder(body, call)
);

/** Tool for `POST /originKeys`. */
export const originKeysTool = bodyTool(
  {
    name: "checkout_originKeys",
    description: "Create originKey values for a list of origin domains (deprecated in favour of client keys).",
    method: "POST",
    path: "/originKeys",
    operationId: "post-originKeys",
  },
  "UtilityRequest with the originDomains array.",
  (client, body, call) => client.originKeys(body, call)
);

/** Tool for `POST /paymentLinks`. */
export const paymentLinksTool = bodyTool(
  {
    name: "checkout_paymentLinks",
    description: "Create a payment link to the hosted payment form.",
    method: "POST",
    path: "/paymentLinks",
    operationId: "post-paymentLinks",
  },
  "PaymentLinkRequest.",
  (client, body, call) => client.paymentLinks(body, call)
);

/** Tool for `GET /paymentLinks/{linkId}`. */
export const getPaymentLinkTool: McpTool = (() => {
  const inputSchema = z.object({ linkId: linkIdSchema, call: callSchema }).strict();
  return {
    name: "checkout_getPaymentLink",
    description: "Retrieve the details of a payment link by its id.",
    method: "GET",
    path: "/paymentLinks/{linkId}",
    operationId: "get-paymentLinks-linkId",
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return defaultClient(client).getPaymentLink(input.linkId, input.call);
    },
  };
})();

/** Tool for `PATCH /paymentLinks/{linkId}`. */
export const updatePaymentLinkTool: McpTool = (() => {
  const inputSchema = z
    .object({ linkId: linkIdSchema, body: bodySchema("UpdatePaymentLinkRequest, for example { status: 'expired' }."), call: callSchema })
    .strict();
  return {
    name: "checkout_updatePaymentLink",
    description: "Update the status of a payment link, for example to force it to expire.",
    method: "PATCH",
    path: "/paymentLinks/{linkId}",
    operationId: "patch-paymentLinks-linkId",
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return defaultClient(client).updatePaymentLink(input.linkId, input.body, input.call);
    },
  };
})();

/** Tool for `POST /paymentMethods`. */
export const paymentMethodsTool = bodyTool(
  {
    name: "checkout_paymentMethods",
    description: "Get the list of payment methods available for a transaction context.",
    method: "POST",
    path: "/paymentMethods",
    operationId: "post-paymentMethods",
  },
  "PaymentMethodsRequest.",
  (client, body, call) => client.paymentMethods(body, call)
);

/** Tool for `POST /paymentMethods/balance`. */
export const paymentMethodsBalanceTool = bodyTool(
  {
    name: "checkout_paymentMethodsBalance",
    description: "Get the balance remaining on a gift card.",
    method: "POST",
    path: "/paymentMethods/balance",
    operationId: "post-paymentMethods-balance",
  },
  "BalanceCheckRequest.",
  (client, body, call) => client.getBalanceOfGiftCard(body, call)
);

/** Tool for `POST /paymentSession`. */
export const paymentSessionTool = bodyTool(
  {
    name: "checkout_paymentSession",
    description: "Create a payment session for the classic Checkout SDK (deprecated).",
    method: "POST",
    path: "/paymentSession",
    operationId: "post-paymentSession",
  },
  "PaymentSetupRequest.",
  (client, body, call) => client.paymentSession(body, call)
);

/** Tool for `POST /payments`. */
export const paymentsTool = bodyTool(
  {
    name: "checkout_payments",
    description: "Start a transaction with payment parameters and shopper input details.",
    method: "POST",
    path: "/payments",
    operationId: "post-payments",
  },
  "PaymentRequest.",
  (client, body, call) => client.payments(body, call)
);

/** Tool for `POST /payments/details`. */
export const paymentsDetailsTool = bodyTool(
  {
    name: "checkout_paymentsDetails",
    description: "Submit details for a payment created with /payments, for example after a redirect.",
    method: "POST",
    path: "/payments/details",
    operationId: "post-payments-details",
  },
  "PaymentDetailsRequest.",
  (client, body, call) => client.paymentsDetails(body, call)
);

/** Tool for `POST /payments/result`. */
export const paymentsResultTool = bodyTool(
  {
    name: "checkout_paymentsResult",
    description: "Verify a payment result using the payload returned from the Checkout SDK (deprecated).",
    method: "POST",
    path: "/payments/result",
    operationId: "post-payments-result",
  },
  "PaymentVerificationRequest.",
  (client, body, call) => client.verifyPaymentResult(body, call)
);

/** Tool for `POST /payments/{paymentPspReference}/amountUpdates`. */
export const amountUpdatesTool = pspTool(
  {
    name: "checkout_amountUpdates",
    description: "Increase or decrease the authorised amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/amountUpdates",
    operationId: "post-payments-paymentPspReference-amountUpdates",
  },
  "PaymentAmountUpdateRequest.",
  (client, pspReference, body, call) => client.updateAuthorisedAmount(pspReference, body, call)
);

/** Tool for `POST /payments/{paymentPspReference}/cancels`. */
export const paymentCancelsTool = pspTool(
  {
    name: "checkout_paymentCancels",
    description: "Cancel an authorised payment identified by its pspReference.",
    method: "POST",
    path: "/payments/{paymentPspReference}/cancels",
    operationId: "post-payments-paymentPspReference-cancels",
  },
  "PaymentCancelRequest.",
  (client, pspReference, body, call) => client.cancelAuthorisedPaymentByPspReference(pspReference, body, call)
);

/** Tool for `POST /payments/{paymentPspReference}/captures`. */
export const paymentCapturesTool = pspTool(
  {
    name: "checkout_paymentCaptures",
    description: "Capture an authorised payment, fully or partially.",
    method: "POST",
    path: "/payments/{paymentPspReference}/captures",
    operationId: "post-payments-paymentPspReference-captures",
  },
  "PaymentCaptureRequest.",
  (client, pspReference, body, call) => client.captureAuthorisedPayment(pspReference, body, call)
);

/** Tool for `POST /payments/{paymentPspReference}/refunds`. */
export const paymentRefundsTool = pspTool(
  {
    name: "checkout_paymentRefunds",
    description: "Refund a captured payment, fully or partially.",
    method: "POST",
    path: "/payments/{paymentPspReference}/refunds",
    operationId: "post-payments-paymentPspReference-refunds",
  },
  "PaymentRefundRequest.",
  (client, pspReference, body, call) => client.refundCapturedPayment(pspReference, body, call)
);

/** Tool for `POST /payments/{paymentPspReference}/reversals`. */
export const paymentReversalsTool = pspTool(
  {
    name: "checkout_paymentReversals",
    description: "Refund a captured payment or cancel an uncaptured one.",
    method: "POST",
    path: "/payments/{paymentPspReference}/reversals",
    operationId: "post-payments-paymentPspReference-reversals",
  },
  "PaymentReversalRequest.",
  (client, pspReference, body, call) => client.refundOrCancelPayment(pspReference, body, call)
);

/** Tool for `POST /sessions`. */
export const sessionsTool = bodyTool(
  {
    name: "checkout_sessions",
    description: "Create a payment session for Web Drop-in and Web Components integrations.",
    method: "POST",
    path: "/sessions",
    operationId: "post-sessions",
  },
  "CreateCheckoutSessionRequest.",
  (client, body, call) => client.sessions(body, call)
);

/** Tool for `GET /sessions/{sessionId}`. */
export const sessionResultTool: McpTool = (() => {
  const inputSchema = z
    .object({
      sessionId: z.string().min(1).describe("A unique identifier of the session."),
      sessionResult: z.string().min(1).describe("The sessionResult value from the Drop-in or Component."),
      call: callSchema,
    })
    .strict();
  return {
    name: "checkout_sessionResult",
    description: "Get the result of a payment session by sessionId and sessionResult.",
    method: "GET",
    path: "/sessions/{sessionId}",
    operationId: "get-sessions-sessionId",
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return defaultClient(client).getResultOfPaymentSession(input.sessionId, input.sessionResult, input.call);
    },
  };
})();

/** Tool for `GET /storedPaymentMethods`. */
export const storedPaymentMethodsTool: McpTool = (() => {
  const inputSchema = z
    .object({
      shopperReference: z.string().optional().describe("Your reference to uniquely identify this shopper."),
      merchantAccount: z.string().optional().describe("Your merchant account."),
      call: callSchema,
    })
    .strict();
  return {
    name: "checkout_storedPaymentMethods",
    description: "List the tokens stored for a shopper's payment details.",
    method: "GET",
    path: "/storedPaymentMethods",
    operationId: "get-storedPaymentMethods",
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      return defaultClient(client).getTokensForStoredPaymentDetails(
        { shopperReference: input.shopperReference, merchantAccount: input.merchantAccount },
        input.call
      );
    },
  };
})();

/** Tool for `DELETE /storedPaymentMethods/{storedPaymentMethodId}`. */
export const deleteStoredPaymentMethodTool: McpTool = (() => {
  const inputSchema = z
    .object({
      storedPaymentMethodId: z.string().min(1).describe("The unique identifier of the token."),
      shopperReference: z.string().min(3).describe("Your reference to uniquely identify this shopper."),
      merchantAccount: z.string().min(1).describe("Your merchant account."),
      call: callSchema,
    })
    .strict();
  return {
    name: "checkout_deleteStoredPaymentMethod",
    description: "Delete the token stored for a shopper's payment details.",
    method: "DELETE",
    path: "/storedPaymentMethods/{storedPaymentMethodId}",
    operationId: "delete-storedPaymentMethods-storedPaymentMethodId",
    inputSchema,
    handler: async (raw, client) => {
      const input = inputSchema.parse(raw);
      await defaultClient(client).deleteTokenForStoredPaymentDetails(
        input.storedPaymentMethodId,
        { shopperReference: input.shopperReference, merchantAccount: input.merchantAccount },
        input.call
      );
      return { deleted: true, storedPaymentMethodId: input.storedPaymentMethodId };
    },
  };
})();

/** All tools exposed by the Checkout MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  applePaySessionsTool,
  cancelsTool,
  cardDetailsTool,
  donationsTool,
  ordersTool,
  cancelOrderTool,
  originKeysTool,
  paymentLinksTool,
  getPaymentLinkTool,
  updatePaymentLinkTool,
  paymentMethodsTool,
  paymentMethodsBalanceTool,
  paymentSessionTool,
  paymentsTool,
  paymentsDetailsTool,
  paymentsResultTool,
  amountUpdatesTool,
  paymentCancelsTool,
  paymentCapturesTool,
  paymentRefundsTool,
  paymentReversalsTool,
  sessionsTool,
  sessionResultTool,
  storedPaymentMethodsTool,
  deleteStoredPaymentMethodTool,
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: CheckoutClient): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data, client);
}
