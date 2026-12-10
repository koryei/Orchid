/**
 * Semantic MCP server for the Adyen Checkout API v70.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CheckoutClient, type JsonObject } from "./client.js";

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.unknown());

const optionalHeadersSchema = z
  .record(z.string())
  .optional()
  .describe("Extra HTTP headers merged over the client defaults.");

const callSchema = z
  .object({
    idempotencyKey: z.string().max(64).optional().describe("Value for the Idempotency-Key header."),
    headers: optionalHeadersSchema,
  })
  .strict()
  .optional()
  .describe("Per-call options such as an idempotency key.");

const pspReferenceField = z
  .string()
  .min(1)
  .describe("The pspReference of the payment this request relates to.");

const bodySchema = (what: string): z.ZodType<JsonObject> =>
  jsonObjectSchema.describe(`JSON request body: ${what}`);

const emptyInputSchema = z.object({ call: callSchema }).strict();

const bodyInputSchema = (what: string) => z.object({ body: bodySchema(what), call: callSchema }).strict();

const pspInputSchema = (what: string) =>
  z
    .object({
      paymentPspReference: pspReferenceField,
      body: bodySchema(what),
      call: callSchema,
    })
    .strict();

const paymentLinkInputSchema = z
  .object({
    linkId: z.string().min(1).describe("Unique identifier of the payment link."),
    call: callSchema,
  })
  .strict();

const updatePaymentLinkInputSchema = z
  .object({
    linkId: z.string().min(1).describe("Unique identifier of the payment link."),
    body: bodySchema("UpdatePaymentLinkRequest, for example { status: 'expired' }."),
    call: callSchema,
  })
  .strict();

const sessionResultInputSchema = z
  .object({
    sessionId: z.string().min(1).describe("A unique identifier of the session."),
    sessionResult: z.string().min(1).describe("The sessionResult value from the Drop-in or Component."),
    call: callSchema,
  })
  .strict();

const storedPaymentMethodsInputSchema = z
  .object({
    shopperReference: z.string().optional().describe("Your reference to uniquely identify this shopper."),
    merchantAccount: z.string().optional().describe("Your merchant account."),
    call: callSchema,
  })
  .strict();

const deleteStoredPaymentMethodInputSchema = z
  .object({
    storedPaymentMethodId: z.string().min(1).describe("The unique identifier of the token."),
    shopperReference: z.string().min(3).describe("Your reference to uniquely identify this shopper."),
    merchantAccount: z.string().min(1).describe("Your merchant account."),
    call: callSchema,
  })
  .strict();

/** A tool exposed by the MCP server. */
export interface McpTool<Input> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Input>;
  handler: (input: Input, client?: CheckoutClient) => Promise<unknown>;
}

function makeTool<Input>(tool: McpTool<Input>): McpTool<Input> {
  return tool;
}

/** Tool for `POST /applePay/sessions`. */
export const applePaySessionsTool = makeTool({
  name: "checkout_applePaySessions",
  description: "Get an Apple Pay session with the data needed for merchant validation.",
  method: "POST",
  path: "/applePay/sessions",
  operationId: "post-applePay-sessions",
  inputSchema: bodyInputSchema("ApplePaySessionRequest with domainName, merchantIdentifier and displayName."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.getApplePaySession(input.body, input.call),
});

/** Tool for `POST /cancels`. */
export const cancelsTool = makeTool({
  name: "checkout_cancels",
  description: "Cancel an authorised payment that has not yet been captured, using your own reference.",
  method: "POST",
  path: "/cancels",
  operationId: "post-cancels",
  inputSchema: bodyInputSchema("StandalonePaymentCancelRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.cancelAuthorisedPayment(input.body, input.call),
});

/** Tool for `POST /cardDetails`. */
export const cardDetailsTool = makeTool({
  name: "checkout_cardDetails",
  description: "Get the list of card brands identified from the first digits of a card number.",
  method: "POST",
  path: "/cardDetails",
  operationId: "post-cardDetails",
  inputSchema: bodyInputSchema("CardDetailsRequest with cardNumber and merchantAccount."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.cardDetails(input.body, input.call),
});

/** Tool for `POST /donations`. */
export const donationsTool = makeTool({
  name: "checkout_donations",
  description: "Start a donation transaction using a donation token from a payment.",
  method: "POST",
  path: "/donations",
  operationId: "post-donations",
  inputSchema: bodyInputSchema("DonationPaymentRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.donations(input.body, input.call),
});

/** Tool for `POST /orders`. */
export const ordersTool = makeTool({
  name: "checkout_orders",
  description: "Create an order to be used for partial payments.",
  method: "POST",
  path: "/orders",
  operationId: "post-orders",
  inputSchema: bodyInputSchema("CreateOrderRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.orders(input.body, input.call),
});

/** Tool for `POST /orders/cancel`. */
export const cancelOrderTool = makeTool({
  name: "checkout_cancelOrder",
  description: "Cancel an order, rolling back every payment made in it.",
  method: "POST",
  path: "/orders/cancel",
  operationId: "post-orders-cancel",
  inputSchema: bodyInputSchema("CancelOrderRequest with order data and merchantAccount."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.cancelOrder(input.body, input.call),
});

/** Tool for `POST /originKeys`. */
export const originKeysTool = makeTool({
  name: "checkout_originKeys",
  description: "Create originKey values for a list of origin domains (deprecated in favour of client keys).",
  method: "POST",
  path: "/originKeys",
  operationId: "post-originKeys",
  inputSchema: bodyInputSchema("UtilityRequest with the originDomains array."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.originKeys(input.body, input.call),
});

/** Tool for `POST /paymentLinks`. */
export const paymentLinksTool = makeTool({
  name: "checkout_paymentLinks",
  description: "Create a payment link to the hosted payment form.",
  method: "POST",
  path: "/paymentLinks",
  operationId: "post-paymentLinks",
  inputSchema: bodyInputSchema("PaymentLinkRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.paymentLinks(input.body, input.call),
});

/** Tool for `GET /paymentLinks/{linkId}`. */
export const getPaymentLinkTool = makeTool({
  name: "checkout_getPaymentLink",
  description: "Retrieve the details of a payment link by its id.",
  method: "GET",
  path: "/paymentLinks/{linkId}",
  operationId: "get-paymentLinks-linkId",
  inputSchema: paymentLinkInputSchema,
  handler: async (input: z.infer<typeof paymentLinkInputSchema>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.getPaymentLink(input.linkId, input.call),
});

/** Tool for `PATCH /paymentLinks/{linkId}`. */
export const updatePaymentLinkTool = makeTool({
  name: "checkout_updatePaymentLink",
  description: "Update the status of a payment link, for example to force it to expire.",
  method: "PATCH",
  path: "/paymentLinks/{linkId}",
  operationId: "patch-paymentLinks-linkId",
  inputSchema: updatePaymentLinkInputSchema,
  handler: async (input: z.infer<typeof updatePaymentLinkInputSchema>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.updatePaymentLink(input.linkId, input.body, input.call),
});

/** Tool for `POST /paymentMethods`. */
export const paymentMethodsTool = makeTool({
  name: "checkout_paymentMethods",
  description: "Get the list of payment methods available for a transaction context.",
  method: "POST",
  path: "/paymentMethods",
  operationId: "post-paymentMethods",
  inputSchema: bodyInputSchema("PaymentMethodsRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.paymentMethods(input.body, input.call),
});

/** Tool for `POST /paymentMethods/balance`. */
export const paymentMethodsBalanceTool = makeTool({
  name: "checkout_paymentMethodsBalance",
  description: "Get the balance remaining on a gift card.",
  method: "POST",
  path: "/paymentMethods/balance",
  operationId: "post-paymentMethods-balance",
  inputSchema: bodyInputSchema("BalanceCheckRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.getBalanceOfGiftCard(input.body, input.call),
});

/** Tool for `POST /paymentSession`. */
export const paymentSessionTool = makeTool({
  name: "checkout_paymentSession",
  description: "Create a payment session for the classic Checkout SDK (deprecated).",
  method: "POST",
  path: "/paymentSession",
  operationId: "post-paymentSession",
  inputSchema: bodyInputSchema("PaymentSetupRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.paymentSession(input.body, input.call),
});

/** Tool for `POST /payments`. */
export const paymentsTool = makeTool({
  name: "checkout_payments",
  description: "Start a transaction with payment parameters and shopper input details.",
  method: "POST",
  path: "/payments",
  operationId: "post-payments",
  inputSchema: bodyInputSchema("PaymentRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.payments(input.body, input.call),
});

/** Tool for `POST /payments/details`. */
export const paymentsDetailsTool = makeTool({
  name: "checkout_paymentsDetails",
  description: "Submit details for a payment created with /payments, for example after a redirect.",
  method: "POST",
  path: "/payments/details",
  operationId: "post-payments-details",
  inputSchema: bodyInputSchema("PaymentDetailsRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.paymentsDetails(input.body, input.call),
});

/** Tool for `POST /payments/result`. */
export const paymentsResultTool = makeTool({
  name: "checkout_paymentsResult",
  description: "Verify a payment result using the payload returned from the Checkout SDK (deprecated).",
  method: "POST",
  path: "/payments/result",
  operationId: "post-payments-result",
  inputSchema: bodyInputSchema("PaymentVerificationRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.verifyPaymentResult(input.body, input.call),
});

/** Tool for `POST /payments/{paymentPspReference}/amountUpdates`. */
export const amountUpdatesTool = makeTool({
  name: "checkout_amountUpdates",
  description: "Increase or decrease the authorised amount of a payment.",
  method: "POST",
  path: "/payments/{paymentPspReference}/amountUpdates",
  operationId: "post-payments-paymentPspReference-amountUpdates",
  inputSchema: pspInputSchema("PaymentAmountUpdateRequest."),
  handler: async (input: z.infer<ReturnType<typeof pspInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.updateAuthorisedAmount(input.paymentPspReference, input.body, input.call),
});

/** Tool for `POST /payments/{paymentPspReference}/cancels`. */
export const paymentCancelsTool = makeTool({
  name: "checkout_paymentCancels",
  description: "Cancel an authorised payment identified by its pspReference.",
  method: "POST",
  path: "/payments/{paymentPspReference}/cancels",
  operationId: "post-payments-paymentPspReference-cancels",
  inputSchema: pspInputSchema("PaymentCancelRequest."),
  handler: async (input: z.infer<ReturnType<typeof pspInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.cancelAuthorisedPaymentByPspReference(input.paymentPspReference, input.body, input.call),
});

/** Tool for `POST /payments/{paymentPspReference}/captures`. */
export const paymentCapturesTool = makeTool({
  name: "checkout_paymentCaptures",
  description: "Capture an authorised payment, fully or partially.",
  method: "POST",
  path: "/payments/{paymentPspReference}/captures",
  operationId: "post-payments-paymentPspReference-captures",
  inputSchema: pspInputSchema("PaymentCaptureRequest."),
  handler: async (input: z.infer<ReturnType<typeof pspInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.captureAuthorisedPayment(input.paymentPspReference, input.body, input.call),
});

/** Tool for `POST /payments/{paymentPspReference}/refunds`. */
export const paymentRefundsTool = makeTool({
  name: "checkout_paymentRefunds",
  description: "Refund a captured payment, fully or partially.",
  method: "POST",
  path: "/payments/{paymentPspReference}/refunds",
  operationId: "post-payments-paymentPspReference-refunds",
  inputSchema: pspInputSchema("PaymentRefundRequest."),
  handler: async (input: z.infer<ReturnType<typeof pspInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.refundCapturedPayment(input.paymentPspReference, input.body, input.call),
});

/** Tool for `POST /payments/{paymentPspReference}/reversals`. */
export const paymentReversalsTool = makeTool({
  name: "checkout_paymentReversals",
  description: "Refund a captured payment or cancel an uncaptured one.",
  method: "POST",
  path: "/payments/{paymentPspReference}/reversals",
  operationId: "post-payments-paymentPspReference-reversals",
  inputSchema: pspInputSchema("PaymentReversalRequest."),
  handler: async (input: z.infer<ReturnType<typeof pspInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.refundOrCancelPayment(input.paymentPspReference, input.body, input.call),
});

/** Tool for `POST /sessions`. */
export const sessionsTool = makeTool({
  name: "checkout_sessions",
  description: "Create a payment session for Web Drop-in and Web Components integrations.",
  method: "POST",
  path: "/sessions",
  operationId: "post-sessions",
  inputSchema: bodyInputSchema("CreateCheckoutSessionRequest."),
  handler: async (input: z.infer<ReturnType<typeof bodyInputSchema>>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.sessions(input.body, input.call),
});

/** Tool for `GET /sessions/{sessionId}`. */
export const sessionResultTool = makeTool({
  name: "checkout_sessionResult",
  description: "Get the result of a payment session by sessionId and sessionResult.",
  method: "GET",
  path: "/sessions/{sessionId}",
  operationId: "get-sessions-sessionId",
  inputSchema: sessionResultInputSchema,
  handler: async (input: z.infer<typeof sessionResultInputSchema>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.getResultOfPaymentSession(input.sessionId, input.sessionResult, input.call),
});

/** Tool for `GET /storedPaymentMethods`. */
export const storedPaymentMethodsTool = makeTool({
  name: "checkout_storedPaymentMethods",
  description: "List the tokens stored for a shopper's payment details.",
  method: "GET",
  path: "/storedPaymentMethods",
  operationId: "get-storedPaymentMethods",
  inputSchema: storedPaymentMethodsInputSchema,
  handler: async (input: z.infer<typeof storedPaymentMethodsInputSchema>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> =>
    client.getTokensForStoredPaymentDetails(
      { shopperReference: input.shopperReference, merchantAccount: input.merchantAccount },
      input.call
    ),
});

/** Tool for `DELETE /storedPaymentMethods/{storedPaymentMethodId}`. */
export const deleteStoredPaymentMethodTool = makeTool({
  name: "checkout_deleteStoredPaymentMethod",
  description: "Delete the token stored for a shopper's payment details.",
  method: "DELETE",
  path: "/storedPaymentMethods/{storedPaymentMethodId}",
  operationId: "delete-storedPaymentMethods-storedPaymentMethodId",
  inputSchema: deleteStoredPaymentMethodInputSchema,
  handler: async (input: z.infer<typeof deleteStoredPaymentMethodInputSchema>, client: CheckoutClient = new CheckoutClient()): Promise<unknown> => {
    await client.deleteTokenForStoredPaymentDetails(
      input.storedPaymentMethodId,
      { shopperReference: input.shopperReference, merchantAccount: input.merchantAccount },
      input.call
    );
    return { deleted: true, storedPaymentMethodId: input.storedPaymentMethodId };
  },
});

/** All tools exposed by the Checkout MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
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
] as McpTool<unknown>[];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(
  name: string,
  rawInput: unknown,
  client?: CheckoutClient
): Promise<unknown> {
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

export { emptyInputSchema };
