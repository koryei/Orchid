/**
 * Semantic MCP server for the Adyen Checkout API (v64).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  CheckoutServiceClient,
  type CheckoutRequest,
  type JsonObject,
  type PaymentLinkRequest,
} from "./client";

const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const addressSchema = z.object({
  city: z.string().max(3000).optional(),
  country: z.string().max(2).optional().describe("Two-character ISO-3166-1 alpha-2 country code."),
  houseNumberOrName: z.string().max(3000).optional(),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
  street: z.string().max(3000).optional(),
});

const additionalDataSchema = z.record(z.string()).describe("Additional key-value data for the request.");

const stringMapSchema = z.record(z.string()).describe("Free-form string map such as payment method details.");

/** Fields accepted by every Checkout operation. */
const merchantFields = {
  merchantAccount: z.string().min(1).describe("The merchant account identifier."),
  additionalData: additionalDataSchema.optional(),
  applicationInfo: z.record(z.unknown()).optional().describe("Information about your application."),
};

/** Optional body fields shared by the transaction-creating operations. */
const transactionFields = {
  amount: amountSchema.optional().describe("The amount for the transaction, in minor units."),
  reference: z.string().max(80).optional().describe("Your unique reference for the payment."),
  returnUrl: z.string().optional().describe("The URL to return the shopper to."),
  paymentMethod: stringMapSchema.optional().describe("Payment method type and its specific fields."),
  billingAddress: addressSchema.optional(),
  deliveryAddress: addressSchema.optional(),
  countryCode: z.string().max(2).optional(),
  shopperLocale: z.string().optional(),
  shopperEmail: z.string().optional(),
  shopperIP: z.string().optional(),
  shopperReference: z.string().min(3).optional(),
  shopperName: z.object({ firstName: z.string(), lastName: z.string() }).optional(),
  shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
  recurringProcessingModel: z.enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"]).optional(),
  storePaymentMethod: z.boolean().optional(),
  selectedBrand: z.string().optional(),
  lineItems: z.array(z.record(z.unknown())).optional(),
  splits: z.array(z.record(z.unknown())).optional(),
};

const paymentParamsSchema = z.object({
  paymentPspReference: z
    .string()
    .min(1)
    .describe("The pspReference of the payment returned by the /payments call."),
});

const linkParamsSchema = z.object({
  linkId: z.string().min(1).describe("Unique identifier of the payment link."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CheckoutServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CheckoutServiceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CheckoutServiceClient) => Promise<unknown>;
}

let sharedClient: CheckoutServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CheckoutServiceClient {
  if (sharedClient === null) {
    sharedClient = new CheckoutServiceClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CheckoutServiceClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "applePaySessions",
    description: "Get an Apple Pay session for an API-only integration using Adyen's Apple Pay certificate.",
    method: "POST",
    path: "/applePay/sessions",
    inputSchema: z.object({
      merchantAccount: z.string().min(1),
      displayName: z.string().min(1).describe("Merchant name shown in the Apple Pay sheet."),
      domainName: z.string().min(1).describe("Domain registered for Apple Pay."),
      merchantIdentifier: z.string().min(1).describe("Merchant identifier registered with Apple Pay."),
    }),
    handler: (input, client) => client.applePaySessions(input as CheckoutRequest),
  }),
  defineTool({
    name: "cancels",
    description: "Cancel an authorised payment that has not yet been captured.",
    method: "POST",
    path: "/cancels",
    inputSchema: z.object({
      ...merchantFields,
      paymentReference: z.string().min(1).describe("The pspReference of the payment to cancel."),
      reference: z.string().min(1).describe("Your reference for the cancellation."),
    }),
    handler: (input, client) => client.cancels(input as CheckoutRequest),
  }),
  defineTool({
    name: "cardDetails",
    description: "Get the list of brands on a card from at least the first six digits of the card number.",
    method: "POST",
    path: "/cardDetails",
    inputSchema: z.object({
      ...merchantFields,
      cardNumber: z.string().min(6).describe("At least the first 8 digits of the card number."),
      supportedBrands: z.array(z.string()).optional(),
      countryCode: z.string().max(2).optional(),
    }),
    handler: (input, client) => client.cardDetails(input as CheckoutRequest),
  }),
  defineTool({
    name: "donations",
    description: "Start a donation transaction using the donation token from a /payments response.",
    method: "POST",
    path: "/donations",
    inputSchema: z.object({
      ...merchantFields,
      ...transactionFields,
      amount: amountSchema,
      donationAccount: z.string().min(1).describe("The donation account configured for the charity."),
      donationToken: z.string().optional().describe("Token generated by the original payment."),
      donationOriginalPspReference: z.string().optional(),
      paymentMethod: stringMapSchema.optional(),
    }),
    handler: (input, client) => client.donations(input as CheckoutRequest),
  }),
  defineTool({
    name: "orders",
    description: "Create an order to be used for partial payments before calling /payments.",
    method: "POST",
    path: "/orders",
    inputSchema: z.object({
      ...merchantFields,
      amount: amountSchema.describe("The total amount of the order."),
      reference: z.string().min(1).describe("A custom reference identifying the order."),
      expiresAt: z.string().optional().describe("ISO-8601 expiry timestamp of the order."),
    }),
    handler: (input, client) => client.orders(input as CheckoutRequest),
  }),
  defineTool({
    name: "ordersCancel",
    description: "Cancel an order, rolling back every payment made in it.",
    method: "POST",
    path: "/orders/cancel",
    inputSchema: z.object({
      ...merchantFields,
      order: z
        .object({ orderData: z.string().min(1), pspReference: z.string().optional() })
        .describe("The order to cancel, identified by its encrypted order data."),
    }),
    handler: (input, client) => client.ordersCancel(input as CheckoutRequest),
  }),
  defineTool({
    name: "originKeys",
    description: "Create originKey values for the given origin domains.",
    method: "POST",
    path: "/originKeys",
    inputSchema: z.object({
      originDomains: z.array(z.string()).min(1).describe("The list of origin domains to generate keys for."),
    }),
    handler: (input, client) => client.originKeys(input as CheckoutRequest),
  }),
  defineTool({
    name: "paymentLinks",
    description: "Create a payment link to the hosted payment form where shoppers can pay.",
    method: "POST",
    path: "/paymentLinks",
    inputSchema: z.object({
      ...merchantFields,
      amount: amountSchema,
      reference: z.string().min(1),
      countryCode: z.string().max(2).optional(),
      shopperLocale: z.string().optional(),
      shopperEmail: z.string().optional(),
      shopperReference: z.string().optional(),
      expiresAt: z.string().optional(),
      reusable: z.boolean().optional(),
    }),
    handler: (input, client) => client.paymentLinks(input as PaymentLinkRequest),
  }),
  defineTool({
    name: "getPaymentLink",
    description: "Retrieve the details of a payment link by its id.",
    method: "GET",
    path: "/paymentLinks/{linkId}",
    inputSchema: linkParamsSchema,
    handler: (input, client) => client.getPaymentLink(input),
  }),
  defineTool({
    name: "updatePaymentLink",
    description: "Update the status of a payment link, for example to force expiry.",
    method: "PATCH",
    path: "/paymentLinks/{linkId}",
    inputSchema: linkParamsSchema.extend({
      status: z.enum(["active", "expired"]).describe("The new status of the payment link."),
    }),
    handler: (input, client) =>
      client.updatePaymentLink({ linkId: input.linkId }, { status: input.status }),
  }),
  defineTool({
    name: "paymentMethods",
    description: "Query the available payment methods for a transaction context.",
    method: "POST",
    path: "/paymentMethods",
    inputSchema: z.object({
      ...merchantFields,
      ...transactionFields,
    }),
    handler: (input, client) => client.paymentMethods(input as CheckoutRequest),
  }),
  defineTool({
    name: "paymentMethodsBalance",
    description: "Retrieve the balance remaining on a shopper's gift card.",
    method: "POST",
    path: "/paymentMethods/balance",
    inputSchema: z.object({
      ...merchantFields,
      amount: amountSchema.optional(),
      paymentMethod: stringMapSchema.describe("Gift card details including number and cvc."),
    }),
    handler: (input, client) => client.paymentMethodsBalance(input as CheckoutRequest),
  }),
  defineTool({
    name: "paymentSession",
    description: "Create a payment session used to start the Classic Checkout SDK.",
    method: "POST",
    path: "/paymentSession",
    inputSchema: z.object({
      ...merchantFields,
      ...transactionFields,
      channel: z.enum(["Web", "Android", "iOS"]).optional(),
      origin: z.string().optional(),
      sdkVersion: z.string().optional(),
      sessionValidity: z.string().optional(),
      token: z.string().optional(),
      enableOneClick: z.boolean().optional(),
      enableRecurring: z.boolean().optional(),
    }),
    handler: (input, client) => client.paymentSession(input as CheckoutRequest),
  }),
  defineTool({
    name: "payments",
    description: "Send payment parameters together with shopper input details to start a transaction.",
    method: "POST",
    path: "/payments",
    inputSchema: z.object({
      ...merchantFields,
      ...transactionFields,
      amount: amountSchema,
      paymentMethod: stringMapSchema,
      reference: z.string().min(1),
    }),
    handler: (input, client) => client.payments(input as CheckoutRequest),
  }),
  defineTool({
    name: "paymentsDetails",
    description: "Submit details for a payment created with /payments, for example after a redirect.",
    method: "POST",
    path: "/payments/details",
    inputSchema: z.object({
      details: z.record(z.string()).describe("The details collected from the shopper or redirect."),
      paymentData: z.string().min(1).describe("The paymentData from the /payments response."),
    }),
    handler: (input, client) => client.paymentsDetails(input as CheckoutRequest),
  }),
  defineTool({
    name: "paymentsResult",
    description: "Verify a payment result using the payload returned by the Checkout SDK.",
    method: "POST",
    path: "/payments/result",
    inputSchema: z.object({
      payload: z.string().min(1).describe("The payload returned from the Checkout SDK."),
    }),
    handler: (input, client) => client.paymentsResult(input as CheckoutRequest),
  }),
  defineTool({
    name: "updateAuthorisedAmount",
    description: "Increase or decrease the authorised amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/amountUpdates",
    inputSchema: paymentParamsSchema.extend({
      ...merchantFields,
      amount: amountSchema,
      reference: z.string().min(1),
      reason: z.enum(["DelayedCharge", "NoShow", "Installment"]).optional(),
    }),
    handler: (input, client) =>
      client.updateAuthorisedAmount({ paymentPspReference: input.paymentPspReference }, input as CheckoutRequest),
  }),
  defineTool({
    name: "cancelAuthorisedPaymentByPspReference",
    description: "Cancel the authorisation of a payment identified by its pspReference.",
    method: "POST",
    path: "/payments/{paymentPspReference}/cancels",
    inputSchema: paymentParamsSchema.extend({
      ...merchantFields,
      reference: z.string().min(1).optional(),
    }),
    handler: (input, client) =>
      client.cancelAuthorisedPaymentByPspReference(
        { paymentPspReference: input.paymentPspReference },
        input as CheckoutRequest
      ),
  }),
  defineTool({
    name: "captureAuthorisedPayment",
    description: "Capture the full or a partial authorised amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/captures",
    inputSchema: paymentParamsSchema.extend({
      ...merchantFields,
      amount: amountSchema.optional(),
      reference: z.string().min(1).optional(),
      lineItems: z.array(z.record(z.unknown())).optional(),
      splits: z.array(z.record(z.unknown())).optional(),
    }),
    handler: (input, client) =>
      client.captureAuthorisedPayment({ paymentPspReference: input.paymentPspReference }, input as CheckoutRequest),
  }),
  defineTool({
    name: "refundCapturedPayment",
    description: "Refund the full or a partial captured amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/refunds",
    inputSchema: paymentParamsSchema.extend({
      ...merchantFields,
      amount: amountSchema.optional(),
      reference: z.string().min(1).optional(),
      splits: z.array(z.record(z.unknown())).optional(),
    }),
    handler: (input, client) =>
      client.refundCapturedPayment({ paymentPspReference: input.paymentPspReference }, input as CheckoutRequest),
  }),
  defineTool({
    name: "refundOrCancelPayment",
    description: "Refund a captured payment or cancel an uncaptured one, reversing the full amount.",
    method: "POST",
    path: "/payments/{paymentPspReference}/reversals",
    inputSchema: paymentParamsSchema.extend({
      ...merchantFields,
      reference: z.string().min(1).optional(),
    }),
    handler: (input, client) =>
      client.refundOrCancelPayment({ paymentPspReference: input.paymentPspReference }, input as CheckoutRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CheckoutServiceClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
