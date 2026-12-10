import { z } from "zod";
import { CheckoutClient, type AdyenCheckoutConfig, type JsonObject } from "./client";

const jsonBodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body sent to the Adyen Checkout API");

const pspReferenceSchema = z
  .string()
  .min(1)
  .describe("The pspReference of the payment, as returned by the /payments endpoint");

const linkIdSchema = z.string().min(1).describe("Unique identifier of the payment link");

const bodyOnly = z.object({ body: jsonBodySchema.optional().default({}) }).strict();

const withPspReference = z
  .object({ paymentPspReference: pspReferenceSchema, body: jsonBodySchema.optional().default({}) })
  .strict();

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<JsonObject>;
  handler: (input: JsonObject, client: CheckoutClient) => Promise<JsonObject>;
}

function tool(
  name: string,
  description: string,
  method: string,
  path: string,
  inputSchema: z.ZodType<JsonObject>,
  handler: (input: JsonObject, client: CheckoutClient) => Promise<JsonObject>
): McpTool {
  return { name, description, method, path, inputSchema, handler };
}

function bodyOf(input: JsonObject): JsonObject {
  const body = input.body;
  return body && typeof body === "object" ? (body as JsonObject) : {};
}

function str(input: JsonObject, key: string): string {
  const value = input[key];
  return typeof value === "string" ? value : "";
}

export const MCP_TOOLS: McpTool[] = [
  tool(
    "getApplePaySession",
    "Get an Apple Pay session for an API-only Apple Pay integration.",
    "POST",
    "/applePay/sessions",
    bodyOnly,
    async (input, client) => client.getApplePaySession(bodyOf(input))
  ),
  tool(
    "cancelAuthorisedPayment",
    "Cancel an authorised payment using a standalone reference.",
    "POST",
    "/cancels",
    bodyOnly,
    async (input, client) => client.cancelAuthorisedPayment(bodyOf(input))
  ),
  tool(
    "cardDetails",
    "Get the list of brands on a card from its first digits.",
    "POST",
    "/cardDetails",
    bodyOnly,
    async (input, client) => client.cardDetails(bodyOf(input))
  ),
  tool(
    "donations",
    "Start a transaction for donations.",
    "POST",
    "/donations",
    bodyOnly,
    async (input, client) => client.donations(bodyOf(input))
  ),
  tool(
    "orders",
    "Create an order to be used for partial payments.",
    "POST",
    "/orders",
    bodyOnly,
    async (input, client) => client.orders(bodyOf(input))
  ),
  tool(
    "cancelOrder",
    "Cancel an order and roll back its payments.",
    "POST",
    "/orders/cancel",
    bodyOnly,
    async (input, client) => client.cancelOrder(bodyOf(input))
  ),
  tool(
    "originKeys",
    "Create originKey values for the supplied domains.",
    "POST",
    "/originKeys",
    bodyOnly,
    async (input, client) => client.originKeys(bodyOf(input))
  ),
  tool(
    "createPaymentLink",
    "Create a payment link for the hosted payment form.",
    "POST",
    "/paymentLinks",
    bodyOnly,
    async (input, client) => client.createPaymentLink(bodyOf(input))
  ),
  tool(
    "getPaymentLink",
    "Retrieve the details of a payment link.",
    "GET",
    "/paymentLinks/{linkId}",
    z.object({ linkId: linkIdSchema }).strict(),
    async (input, client) => client.getPaymentLink(str(input, "linkId"))
  ),
  tool(
    "updatePaymentLink",
    "Update the status of a payment link.",
    "PATCH",
    "/paymentLinks/{linkId}",
    z.object({ linkId: linkIdSchema, body: jsonBodySchema.optional().default({}) }).strict(),
    async (input, client) => client.updatePaymentLink(str(input, "linkId"), bodyOf(input))
  ),
  tool(
    "paymentMethods",
    "Get the list of available payment methods for a transaction context.",
    "POST",
    "/paymentMethods",
    bodyOnly,
    async (input, client) => client.paymentMethods(bodyOf(input))
  ),
  tool(
    "getBalanceOfGiftCard",
    "Get the balance remaining on a gift card.",
    "POST",
    "/paymentMethods/balance",
    bodyOnly,
    async (input, client) => client.getBalanceOfGiftCard(bodyOf(input))
  ),
  tool(
    "paymentSession",
    "Create a payment session for the classic Checkout SDK.",
    "POST",
    "/paymentSession",
    bodyOnly,
    async (input, client) => client.paymentSession(bodyOf(input))
  ),
  tool(
    "payments",
    "Start a transaction with the collected payment details.",
    "POST",
    "/payments",
    bodyOnly,
    async (input, client) => client.payments(bodyOf(input))
  ),
  tool(
    "paymentsDetails",
    "Submit details for an ongoing payment.",
    "POST",
    "/payments/details",
    bodyOnly,
    async (input, client) => client.paymentsDetails(bodyOf(input))
  ),
  tool(
    "verifyPaymentResult",
    "Verify a payment result payload returned by the Checkout SDK.",
    "POST",
    "/payments/result",
    bodyOnly,
    async (input, client) => client.verifyPaymentResult(bodyOf(input))
  ),
  tool(
    "updateAuthorisedAmount",
    "Update the authorised amount of a payment.",
    "POST",
    "/payments/{paymentPspReference}/amountUpdates",
    withPspReference,
    async (input, client) => client.updateAuthorisedAmount(str(input, "paymentPspReference"), bodyOf(input))
  ),
  tool(
    "cancelAuthorisedPaymentByPspReference",
    "Cancel an authorised payment by pspReference.",
    "POST",
    "/payments/{paymentPspReference}/cancels",
    withPspReference,
    async (input, client) =>
      client.cancelAuthorisedPaymentByPspReference(str(input, "paymentPspReference"), bodyOf(input))
  ),
  tool(
    "captureAuthorisedPayment",
    "Capture an authorised payment.",
    "POST",
    "/payments/{paymentPspReference}/captures",
    withPspReference,
    async (input, client) => client.captureAuthorisedPayment(str(input, "paymentPspReference"), bodyOf(input))
  ),
  tool(
    "refundCapturedPayment",
    "Refund a captured payment.",
    "POST",
    "/payments/{paymentPspReference}/refunds",
    withPspReference,
    async (input, client) => client.refundCapturedPayment(str(input, "paymentPspReference"), bodyOf(input))
  ),
  tool(
    "refundOrCancelPayment",
    "Refund or cancel a payment depending on its capture state.",
    "POST",
    "/payments/{paymentPspReference}/reversals",
    withPspReference,
    async (input, client) => client.refundOrCancelPayment(str(input, "paymentPspReference"), bodyOf(input))
  ),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((t) => t.name === name);
}

export async function callTool(name: string, input: JsonObject, client: CheckoutClient): Promise<JsonObject> {
  const found = findTool(name);
  if (!found) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = found.inputSchema.parse(input) as JsonObject;
  return found.handler(parsed, client);
}

export interface McpServer {
  tools: McpTool[];
  call: (name: string, input: JsonObject) => Promise<JsonObject>;
}

export function createMcpServer(config: AdyenCheckoutConfig = {}): McpServer {
  const client = new CheckoutClient(config);
  return {
    tools: MCP_TOOLS,
    call: (name, input) => callTool(name, input, client),
  };
}
