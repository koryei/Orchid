/**
 * Semantic MCP server for the Adyen Checkout API v46.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import { CheckoutClient, type JsonObject } from "./client";

export type ToolInput = Record<string, unknown>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: ToolInput) => Promise<JsonObject>;
}

interface ToolDefinition<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (args: z.infer<S>, client: CheckoutClient) => Promise<JsonObject>;
}

export const idempotencyKeySchema = z
  .string()
  .max(64)
  .optional()
  .describe("A unique identifier for the message with a maximum of 64 characters.");

export const bodySchema = z.record(z.unknown()).describe("JSON request body for the operation.");

const bodyOnlySchema = z
  .object({
    body: bodySchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

const pspReferenceSchema = z
  .string()
  .min(1)
  .describe("The pspReference of the payment.");

const pspWithBodySchema = z
  .object({
    paymentPspReference: pspReferenceSchema,
    body: bodySchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

const linkIdSchema = z.string().min(1).describe("Unique identifier of the payment link.");

const linkIdWithBodySchema = z
  .object({
    linkId: linkIdSchema,
    body: bodySchema,
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

const linkIdOnlySchema = z.object({ linkId: linkIdSchema }).strict();

export function createMcpTools(client: CheckoutClient): McpTool[] {
  const tool = <S extends z.ZodTypeAny>(def: ToolDefinition<S>): McpTool => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    inputSchema: def.inputSchema,
    handler: async (input: ToolInput): Promise<JsonObject> => {
      const args = def.inputSchema.parse(input) as z.infer<S>;
      return def.run(args, client);
    },
  });

  return [
    tool({
      name: "post-applePay-sessions",
      description: "Get an Apple Pay session for an API-only integration.",
      method: "POST",
      path: "/applePay/sessions",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.getApplePaySession(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-cancels",
      description: "Cancel an authorised payment using your own reference.",
      method: "POST",
      path: "/cancels",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.cancelAuthorisedPayment(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-cardDetails",
      description: "Get the list of brands on the card from the first digits.",
      method: "POST",
      path: "/cardDetails",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.cardDetails(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-donations",
      description: "Start a transaction for donations.",
      method: "POST",
      path: "/donations",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.donations(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-orders",
      description: "Create an order for partial payments.",
      method: "POST",
      path: "/orders",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.orders(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-orders-cancel",
      description: "Cancel an order and roll back its payments.",
      method: "POST",
      path: "/orders/cancel",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.cancelOrder(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-originKeys",
      description: "Create origin key values for domains.",
      method: "POST",
      path: "/originKeys",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.originKeys(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-paymentLinks",
      description: "Create a payment link for the hosted payment form.",
      method: "POST",
      path: "/paymentLinks",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.paymentLinks(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "get-paymentLinks-linkId",
      description: "Get the details of a payment link.",
      method: "GET",
      path: "/paymentLinks/{linkId}",
      inputSchema: linkIdOnlySchema,
      run: (args, c) => c.getPaymentLink(args.linkId),
    }),
    tool({
      name: "patch-paymentLinks-linkId",
      description: "Update the status of a payment link.",
      method: "PATCH",
      path: "/paymentLinks/{linkId}",
      inputSchema: linkIdWithBodySchema,
      run: (args, c) => c.updatePaymentLink(args.linkId, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-paymentMethods",
      description: "Get the list of available payment methods.",
      method: "POST",
      path: "/paymentMethods",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.paymentMethods(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-paymentMethods-balance",
      description: "Get the balance of a gift card.",
      method: "POST",
      path: "/paymentMethods/balance",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.getBalanceOfGiftCard(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-paymentSession",
      description: "Create a payment session for the Classic Checkout SDK.",
      method: "POST",
      path: "/paymentSession",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.paymentSession(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments",
      description: "Start a payment transaction.",
      method: "POST",
      path: "/payments",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.payments(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-details",
      description: "Submit details for a payment that needs additional action.",
      method: "POST",
      path: "/payments/details",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.paymentsDetails(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-result",
      description: "Verify a payment result payload from the Checkout SDK.",
      method: "POST",
      path: "/payments/result",
      inputSchema: bodyOnlySchema,
      run: (args, c) => c.verifyPaymentResult(args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-paymentPspReference-amountUpdates",
      description: "Update the authorised amount of a payment.",
      method: "POST",
      path: "/payments/{paymentPspReference}/amountUpdates",
      inputSchema: pspWithBodySchema,
      run: (args, c) => c.updateAuthorisedAmount(args.paymentPspReference, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-paymentPspReference-cancels",
      description: "Cancel an authorised payment by pspReference.",
      method: "POST",
      path: "/payments/{paymentPspReference}/cancels",
      inputSchema: pspWithBodySchema,
      run: (args, c) => c.cancelAuthorisedPaymentByPspReference(args.paymentPspReference, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-paymentPspReference-captures",
      description: "Capture an authorised payment.",
      method: "POST",
      path: "/payments/{paymentPspReference}/captures",
      inputSchema: pspWithBodySchema,
      run: (args, c) => c.captureAuthorisedPayment(args.paymentPspReference, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-paymentPspReference-refunds",
      description: "Refund a captured payment.",
      method: "POST",
      path: "/payments/{paymentPspReference}/refunds",
      inputSchema: pspWithBodySchema,
      run: (args, c) => c.refundCapturedPayment(args.paymentPspReference, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
    tool({
      name: "post-payments-paymentPspReference-reversals",
      description: "Refund or cancel a payment depending on its capture state.",
      method: "POST",
      path: "/payments/{paymentPspReference}/reversals",
      inputSchema: pspWithBodySchema,
      run: (args, c) => c.refundOrCancelPayment(args.paymentPspReference, args.body, { idempotencyKey: args.idempotencyKey }),
    }),
  ];
}

export const MCP_TOOLS: McpTool[] = createMcpTools(new CheckoutClient());

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((t) => t.name === name);
}
