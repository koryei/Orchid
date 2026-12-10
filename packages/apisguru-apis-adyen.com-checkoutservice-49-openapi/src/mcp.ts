/**
 * Semantic MCP server for the Adyen Checkout API v49.
 *
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  CheckoutService49Client,
  type JsonObject,
  type OperationResult,
  type SDKClientOptions,
} from "./client";

const idempotencyKeySchema = z
  .string()
  .max(64, "Idempotency-Key must be at most 64 characters")
  .optional()
  .describe("A unique identifier for the message with a maximum of 64 characters (a UUID is recommended).");

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body for the operation.");

const paymentPspReferenceSchema = z
  .string()
  .min(1)
  .describe("The pspReference of the payment.");

const linkIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Unique identifier of the payment link.");

const bodyOnlySchema = z.object({ body: bodySchema, idempotencyKey: idempotencyKeySchema });

const pspReferenceBodySchema = z.object({
  paymentPspReference: paymentPspReferenceSchema,
  body: bodySchema,
  idempotencyKey: idempotencyKeySchema,
});

export interface ToolContext {
  client: CheckoutService49Client;
}

export interface ToolResult {
  status: number;
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

function toToolResult(result: OperationResult<unknown>): ToolResult {
  const data = result.data;
  return {
    status: result.status,
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data ?? null),
      },
    ],
  };
}

function errorResult(message: string): ToolResult {
  return { status: 0, content: [{ type: "text", text: message }], isError: true };
}

async function run(
  ctx: ToolContext,
  operationId: string,
  options: {
    pathParams?: Record<string, string>;
    body?: unknown;
    idempotencyKey?: string;
  }
): Promise<ToolResult> {
  try {
    const result = await ctx.client.callOperation(operationId, {
      pathParams: options.pathParams,
      body: options.body,
      idempotencyKey: options.idempotencyKey,
    });
    return toToolResult(result);
  } catch (error) {
    return errorResult(error instanceof Error ? error.message : "Unknown error");
  }
}

/** A tool as exposed to an MCP host: schema plus an executable handler. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: JsonObject, ctx: ToolContext) => Promise<ToolResult>;
}

interface ToolDefinition<Schema extends z.ZodType<JsonObject>> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  handler: (input: z.infer<Schema>, ctx: ToolContext) => Promise<ToolResult>;
}

/** Validates the raw tool input against its schema before invoking the typed handler. */
function defineTool<Schema extends z.ZodType<JsonObject>>(definition: ToolDefinition<Schema>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, ctx) => {
      const parsed = definition.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(`Invalid input: ${parsed.error.message}`);
      }
      return definition.handler(parsed.data, ctx);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "post_applePay_sessions",
    description: "Get an Apple Pay session: returns the session data needed to complete Apple Pay merchant validation.",
    method: "POST",
    path: "/applePay/sessions",
    operationId: "post-applePay-sessions",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-applePay-sessions", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_cancels",
    description: "Cancel an authorised payment that has not yet been captured, using your own reference.",
    method: "POST",
    path: "/cancels",
    operationId: "post-cancels",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-cancels", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_cardDetails",
    description: "Get the list of brands on a card from the first digits of the card number.",
    method: "POST",
    path: "/cardDetails",
    operationId: "post-cardDetails",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-cardDetails", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_donations",
    description: "Start a transaction for donations using a donation token.",
    method: "POST",
    path: "/donations",
    operationId: "post-donations",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-donations", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_orders",
    description: "Create an order to be used for partial payments.",
    method: "POST",
    path: "/orders",
    operationId: "post-orders",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-orders", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_orders_cancel",
    description: "Cancel an order, rolling back all payments made in it.",
    method: "POST",
    path: "/orders/cancel",
    operationId: "post-orders-cancel",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-orders-cancel", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_originKeys",
    description: "Create originKey values for origin domains.",
    method: "POST",
    path: "/originKeys",
    operationId: "post-originKeys",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-originKeys", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_paymentLinks",
    description: "Create a payment link to the hosted payment form.",
    method: "POST",
    path: "/paymentLinks",
    operationId: "post-paymentLinks",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-paymentLinks", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "get_paymentLinks_linkId",
    description: "Get the details of a payment link by its unique identifier.",
    method: "GET",
    path: "/paymentLinks/{linkId}",
    operationId: "get-paymentLinks-linkId",
    inputSchema: z.object({ linkId: linkIdSchema }),
    handler: (input, ctx) => run(ctx, "get-paymentLinks-linkId", { pathParams: { linkId: input.linkId } }),
  }),
  defineTool({
    name: "patch_paymentLinks_linkId",
    description: "Update the status of a payment link, for example to force expiry.",
    method: "PATCH",
    path: "/paymentLinks/{linkId}",
    operationId: "patch-paymentLinks-linkId",
    inputSchema: z.object({
      linkId: linkIdSchema,
      body: z
        .object({ status: z.enum(["expired"]).describe("The new status of the payment link.") })
        .describe("JSON request body for the operation."),
    }),
    handler: (input, ctx) =>
      run(ctx, "patch-paymentLinks-linkId", { pathParams: { linkId: input.linkId }, body: input.body }),
  }),
  defineTool({
    name: "post_paymentMethods",
    description: "Get the list of available payment methods for a transaction context.",
    method: "POST",
    path: "/paymentMethods",
    operationId: "post-paymentMethods",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-paymentMethods", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_paymentMethods_balance",
    description: "Get the balance of a gift card.",
    method: "POST",
    path: "/paymentMethods/balance",
    operationId: "post-paymentMethods-balance",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-paymentMethods-balance", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_paymentSession",
    description: "Create a payment session for the Checkout SDK (deprecated).",
    method: "POST",
    path: "/paymentSession",
    operationId: "post-paymentSession",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-paymentSession", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_payments",
    description: "Start a transaction: submit payment parameters together with collected shopper details.",
    method: "POST",
    path: "/payments",
    operationId: "post-payments",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_payments_details",
    description: "Submit details for a payment created using /payments.",
    method: "POST",
    path: "/payments/details",
    operationId: "post-payments-details",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-details", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_payments_result",
    description: "Verify a payment result using the payload returned from the Checkout SDK (deprecated).",
    method: "POST",
    path: "/payments/result",
    operationId: "post-payments-result",
    inputSchema: bodyOnlySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-result", { body: input.body, idempotencyKey: input.idempotencyKey }),
  }),
  defineTool({
    name: "post_payments_paymentPspReference_amountUpdates",
    description: "Update the authorised amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/amountUpdates",
    operationId: "post-payments-paymentPspReference-amountUpdates",
    inputSchema: pspReferenceBodySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-paymentPspReference-amountUpdates", {
        pathParams: { paymentPspReference: input.paymentPspReference },
        body: input.body,
        idempotencyKey: input.idempotencyKey,
      }),
  }),
  defineTool({
    name: "post_payments_paymentPspReference_cancels",
    description: "Cancel an authorised payment using its pspReference.",
    method: "POST",
    path: "/payments/{paymentPspReference}/cancels",
    operationId: "post-payments-paymentPspReference-cancels",
    inputSchema: pspReferenceBodySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-paymentPspReference-cancels", {
        pathParams: { paymentPspReference: input.paymentPspReference },
        body: input.body,
        idempotencyKey: input.idempotencyKey,
      }),
  }),
  defineTool({
    name: "post_payments_paymentPspReference_captures",
    description: "Capture an authorised payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/captures",
    operationId: "post-payments-paymentPspReference-captures",
    inputSchema: pspReferenceBodySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-paymentPspReference-captures", {
        pathParams: { paymentPspReference: input.paymentPspReference },
        body: input.body,
        idempotencyKey: input.idempotencyKey,
      }),
  }),
  defineTool({
    name: "post_payments_paymentPspReference_refunds",
    description: "Refund a captured payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/refunds",
    operationId: "post-payments-paymentPspReference-refunds",
    inputSchema: pspReferenceBodySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-paymentPspReference-refunds", {
        pathParams: { paymentPspReference: input.paymentPspReference },
        body: input.body,
        idempotencyKey: input.idempotencyKey,
      }),
  }),
  defineTool({
    name: "post_payments_paymentPspReference_reversals",
    description: "Refund a captured payment or cancel an uncaptured one.",
    method: "POST",
    path: "/payments/{paymentPspReference}/reversals",
    operationId: "post-payments-paymentPspReference-reversals",
    inputSchema: pspReferenceBodySchema,
    handler: (input, ctx) =>
      run(ctx, "post-payments-paymentPspReference-reversals", {
        pathParams: { paymentPspReference: input.paymentPspReference },
        body: input.body,
        idempotencyKey: input.idempotencyKey,
      }),
  }),
];

export function createToolContext(options: SDKClientOptions = {}): ToolContext {
  return { client: new CheckoutService49Client(options) };
}

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: JsonObject, ctx: ToolContext): Promise<ToolResult> {
  const tool = findTool(name);
  if (!tool) {
    return errorResult(`Unknown tool: ${name}`);
  }
  return tool.handler(input, ctx);
}

export type McpToolName = (typeof MCP_TOOLS)[number]["name"];
