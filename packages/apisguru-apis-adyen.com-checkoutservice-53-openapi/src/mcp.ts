/**
 * Semantic MCP server for the Adyen Checkout API (v53).
 * Every tool exposes a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CheckoutClient, createClient, DEFAULT_BASE_URL } from "./client.js";

export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown, client?: CheckoutClient) => Promise<unknown>;
}

interface ToolShape<S extends z.ZodObject<z.ZodRawShape>> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CheckoutClient) => Promise<unknown>;
}

function defineTool<S extends z.ZodObject<z.ZodRawShape>>(shape: ToolShape<S>): ToolDefinition {
  return {
    name: shape.name,
    description: shape.description,
    method: shape.method,
    path: shape.path,
    inputSchema: shape.inputSchema,
    handler: async (input: unknown, client?: CheckoutClient): Promise<unknown> => {
      const parsed = shape.inputSchema.parse(input);
      const activeClient =
        client ?? createClient({ baseUrl: process.env.ADYEN_CHECKOUT_BASE_URL ?? DEFAULT_BASE_URL });
      return shape.handler(parsed, activeClient);
    },
  };
}

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const jsonObjectSchema = z.record(jsonValueSchema);

const bodySchema = jsonObjectSchema.describe("JSON request body");

const idempotencyKeySchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Unique message identifier (max 64 chars, UUID recommended)");

const pspReferenceSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The pspReference of the payment");

const linkIdSchema = z.string().min(1).max(80).describe("Unique identifier of the payment link");

function bodyTool(names: {
  name: string;
  description: string;
  path: string;
  call: (client: CheckoutClient, body: unknown, idempotencyKey?: string) => Promise<unknown>;
}): ToolDefinition {
  return defineTool({
    name: names.name,
    description: names.description,
    method: "POST",
    path: names.path,
    inputSchema: z.object({ body: bodySchema, idempotencyKey: idempotencyKeySchema }).strict(),
    handler: (input, client) => names.call(client, input.body, input.idempotencyKey),
  });
}

function pspTool(names: {
  name: string;
  description: string;
  path: string;
  call: (client: CheckoutClient, pspReference: string, body: unknown, idempotencyKey?: string) => Promise<unknown>;
}): ToolDefinition {
  return defineTool({
    name: names.name,
    description: names.description,
    method: "POST",
    path: names.path,
    inputSchema: z
      .object({ paymentPspReference: pspReferenceSchema, body: bodySchema, idempotencyKey: idempotencyKeySchema })
      .strict(),
    handler: (input, client) => names.call(client, input.paymentPspReference, input.body, input.idempotencyKey),
  });
}

export const MCP_TOOLS: ReadonlyArray<ToolDefinition> = [
  bodyTool({
    name: "applePaySessions",
    description: "Get an Apple Pay session for API-only integrations using Adyen's Apple Pay certificate.",
    path: "/applePay/sessions",
    call: (client, body, key) => client.applePaySessions(body, key),
  }),
  bodyTool({
    name: "cancels",
    description: "Cancel an authorised payment that has not yet been captured.",
    path: "/cancels",
    call: (client, body, key) => client.cancels(body, key),
  }),
  bodyTool({
    name: "cardDetails",
    description: "Get the list of brands on a card from the first digits of the card number.",
    path: "/cardDetails",
    call: (client, body, key) => client.cardDetails(body, key),
  }),
  bodyTool({
    name: "donations",
    description: "Start a donation transaction using a donation token.",
    path: "/donations",
    call: (client, body, key) => client.donations(body, key),
  }),
  bodyTool({
    name: "orders",
    description: "Create an order to be used for partial payments.",
    path: "/orders",
    call: (client, body, key) => client.orders(body, key),
  }),
  bodyTool({
    name: "ordersCancel",
    description: "Cancel an order, rolling back every payment made in it.",
    path: "/orders/cancel",
    call: (client, body, key) => client.ordersCancel(body, key),
  }),
  bodyTool({
    name: "originKeys",
    description: "Create originKey values for a list of origin domains.",
    path: "/originKeys",
    call: (client, body, key) => client.originKeys(body, key),
  }),
  bodyTool({
    name: "paymentLinksCreate",
    description: "Create a payment link to the hosted payment form.",
    path: "/paymentLinks",
    call: (client, body, key) => client.paymentLinksCreate(body, key),
  }),
  defineTool({
    name: "paymentLinksGet",
    description: "Get the details of a payment link by its id.",
    method: "GET",
    path: "/paymentLinks/{linkId}",
    inputSchema: z
      .object({ linkId: linkIdSchema, pageSize: z.number().int().positive().optional(), pageNumber: z.number().int().positive().optional() })
      .strict(),
    handler: (input, client) =>
      client.paymentLinksGet(input.linkId, { pageSize: input.pageSize, pageNumber: input.pageNumber }),
  }),
  defineTool({
    name: "paymentLinksUpdate",
    description: "Update the status of a payment link, for example to force its expiry.",
    method: "PATCH",
    path: "/paymentLinks/{linkId}",
    inputSchema: z.object({ linkId: linkIdSchema, body: bodySchema }).strict(),
    handler: (input, client) => client.paymentLinksUpdate(input.linkId, input.body),
  }),
  bodyTool({
    name: "paymentMethods",
    description: "Get the list of available payment methods for a transaction context.",
    path: "/paymentMethods",
    call: (client, body, key) => client.paymentMethods(body, key),
  }),
  bodyTool({
    name: "paymentMethodsBalance",
    description: "Get the balance of a gift card.",
    path: "/paymentMethods/balance",
    call: (client, body, key) => client.paymentMethodsBalance(body, key),
  }),
  bodyTool({
    name: "paymentSession",
    description: "Create a payment session data object for the classic Checkout SDK (deprecated).",
    path: "/paymentSession",
    call: (client, body, key) => client.paymentSession(body, key),
  }),
  bodyTool({
    name: "payments",
    description: "Start a transaction: submit payment parameters with shopper input details.",
    path: "/payments",
    call: (client, body, key) => client.payments(body, key),
  }),
  bodyTool({
    name: "paymentsDetails",
    description: "Submit details for a payment created with /payments, for example after a redirect.",
    path: "/payments/details",
    call: (client, body, key) => client.paymentsDetails(body, key),
  }),
  bodyTool({
    name: "paymentsResult",
    description: "Verify a payment result using the payload returned from the Checkout SDK (deprecated).",
    path: "/payments/result",
    call: (client, body, key) => client.paymentsResult(body, key),
  }),
  pspTool({
    name: "paymentsAmountUpdates",
    description: "Update the authorised amount of a payment.",
    path: "/payments/{paymentPspReference}/amountUpdates",
    call: (client, psp, body, key) => client.paymentsAmountUpdates(psp, body, key),
  }),
  pspTool({
    name: "paymentsCancels",
    description: "Cancel an authorised payment by its pspReference.",
    path: "/payments/{paymentPspReference}/cancels",
    call: (client, psp, body, key) => client.paymentsCancels(psp, body, key),
  }),
  pspTool({
    name: "paymentsCaptures",
    description: "Capture an authorised payment, fully or partially.",
    path: "/payments/{paymentPspReference}/captures",
    call: (client, psp, body, key) => client.paymentsCaptures(psp, body, key),
  }),
  pspTool({
    name: "paymentsRefunds",
    description: "Refund a captured payment, fully or partially.",
    path: "/payments/{paymentPspReference}/refunds",
    call: (client, psp, body, key) => client.paymentsRefunds(psp, body, key),
  }),
  pspTool({
    name: "paymentsReversals",
    description: "Refund a captured payment or cancel an uncaptured one.",
    path: "/payments/{paymentPspReference}/reversals",
    call: (client, psp, body, key) => client.paymentsReversals(psp, body, key),
  }),
];

export function findTool(name: string): ToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, client?: CheckoutClient): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

export function listTools(): ReadonlyArray<{ name: string; description: string; inputSchema: z.ZodObject<z.ZodRawShape> }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
