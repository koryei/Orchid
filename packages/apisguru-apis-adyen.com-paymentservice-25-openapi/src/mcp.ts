/**
 * Semantic MCP server for the Adyen Payment API v25.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { PaymentClient } from "./client.js";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().max(3000),
    country: z.string().describe("Two-character ISO 3166-1 alpha-2 country code."),
    houseNumberOrName: z.string().max(3000),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string().max(3000),
  })
  .strict();

const nameSchema = z.object({ firstName: z.string(), lastName: z.string() }).strict();

const cardSchema = z
  .object({
    cvc: z.string().min(1).max(20).optional(),
    expiryMonth: z.string().min(1).max(2).optional(),
    expiryYear: z.string().length(4).optional(),
    holderName: z.string().min(1).max(50).optional(),
    issueNumber: z.string().min(1).max(2).optional(),
    number: z.string().min(4).max(19).optional(),
    startMonth: z.string().min(1).max(2).optional(),
    startYear: z.string().length(4).optional(),
  })
  .strict();

const bankAccountSchema = z
  .object({
    bankAccountNumber: z.string().optional(),
    bankCity: z.string().optional(),
    bankLocationId: z.string().optional(),
    bankName: z.string().optional(),
    bic: z.string().optional(),
    countryCode: z.string().optional(),
    iban: z.string().optional(),
    ownerName: z.string().optional(),
    taxId: z.string().optional(),
  })
  .strict();

const browserInfoSchema = z.object({ acceptHeader: z.string(), userAgent: z.string() }).strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const installmentsSchema = z.object({ value: z.number().int().positive() }).strict();

const mandateSchema = z
  .object({
    amount: z.string(),
    amountRule: z.enum(["max", "exact"]).optional(),
    billingAttemptsRule: z.enum(["on", "before", "after"]).optional(),
    billingDay: z.string().optional(),
    endsAt: z.string(),
    frequency: z.enum(["adhoc", "daily", "weekly", "biWeekly", "monthly", "quarterly", "halfYearly", "yearly"]),
    remarks: z.string().optional(),
    startsAt: z.string().optional(),
  })
  .strict();

const threeDSecureDataSchema = z
  .object({
    authenticationResponse: z.enum(["Y", "N", "U", "A"]).optional(),
    cavv: z.string().optional(),
    cavvAlgorithm: z.string().optional(),
    directoryResponse: z.enum(["A", "C", "D", "I", "N", "R", "U", "Y"]).optional(),
    eci: z.string().optional(),
    xid: z.string().optional(),
  })
  .strict();

const forexQuoteSchema = z
  .object({
    account: z.string().optional(),
    accountType: z.string().optional(),
    baseAmount: amountSchema.optional(),
    basePoints: z.number().int(),
    buy: amountSchema.optional(),
    interbank: amountSchema.optional(),
    reference: z.string().optional(),
    sell: amountSchema.optional(),
    signature: z.string().optional(),
    source: z.string().optional(),
    type: z.string().optional(),
    validTill: z.string(),
  })
  .strict();

const additionalDataSchema = z
  .record(z.string())
  .describe("Extra key/value data required for a particular request.");

const shopperInteractionSchema = z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]);

const authoriseInputSchema = z
  .object({
    additionalAmount: amountSchema.optional(),
    additionalData: additionalDataSchema.optional(),
    amount: amountSchema.describe("The amount information for the transaction."),
    bankAccount: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    browserInfo: browserInfoSchema.optional(),
    captureDelayHours: z.number().int().optional(),
    card: cardSchema.optional(),
    dateOfBirth: z.string().optional(),
    dccQuote: forexQuoteSchema.optional(),
    deliveryAddress: addressSchema.optional(),
    deliveryDate: z.string().optional(),
    deviceFingerprint: z.string().max(5000).optional(),
    entityType: z.enum(["NaturalPerson", "CompanyName"]).optional(),
    fraudOffset: z.number().int().optional(),
    installments: installmentsSchema.optional(),
    mandate: mandateSchema.optional(),
    mcc: z.string().optional(),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    merchantOrderReference: z.string().optional(),
    metadata: z.record(z.string()).optional(),
    mpiData: threeDSecureDataSchema.optional(),
    nationality: z.string().max(2).optional(),
    orderReference: z.string().optional(),
    recurring: recurringSchema.optional(),
    reference: z.string().max(80).describe("Your unique reference for the payment."),
    selectedBrand: z.string().optional(),
    selectedRecurringDetailReference: z.string().optional(),
    sessionId: z.string().optional(),
    shopperEmail: z.string().optional(),
    shopperIP: z.string().optional(),
    shopperInteraction: shopperInteractionSchema.optional(),
    shopperLocale: z.string().optional(),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().optional(),
    shopperStatement: z.string().optional(),
    socialSecurityNumber: z.string().optional(),
    store: z.string().min(1).max(16).optional(),
    telephoneNumber: z.string().optional(),
    totalsGroup: z.string().min(1).max(16).optional(),
  })
  .strict();

const authorise3dInputSchema = z
  .object({
    additionalAmount: amountSchema.optional(),
    additionalData: additionalDataSchema.optional(),
    amount: amountSchema.optional(),
    billingAddress: addressSchema.optional(),
    browserInfo: browserInfoSchema.optional(),
    captureDelayHours: z.number().int().optional(),
    dateOfBirth: z.string().optional(),
    dccQuote: forexQuoteSchema.optional(),
    deliveryAddress: addressSchema.optional(),
    deliveryDate: z.string().optional(),
    deviceFingerprint: z.string().max(5000).optional(),
    fraudOffset: z.number().int().optional(),
    installments: installmentsSchema.optional(),
    mcc: z.string().optional(),
    md: z.string().min(1).describe("The payment session identifier returned by the card issuer."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    merchantOrderReference: z.string().optional(),
    metadata: z.record(z.string()).optional(),
    orderReference: z.string().optional(),
    paResponse: z.string().min(1).describe("Payment authorisation response returned by the card issuer."),
    recurring: recurringSchema.optional(),
    reference: z.string().max(80).optional(),
    selectedBrand: z.string().optional(),
    selectedRecurringDetailReference: z.string().optional(),
    sessionId: z.string().optional(),
    shopperEmail: z.string().optional(),
    shopperIP: z.string().optional(),
    shopperInteraction: shopperInteractionSchema.optional(),
    shopperLocale: z.string().optional(),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().optional(),
    shopperStatement: z.string().optional(),
    socialSecurityNumber: z.string().optional(),
    store: z.string().min(1).max(16).optional(),
    telephoneNumber: z.string().optional(),
    totalsGroup: z.string().min(1).max(16).optional(),
  })
  .strict();

const modificationBase = {
  additionalData: additionalDataSchema.optional(),
  merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
  originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  reference: z.string().max(80).optional(),
  tenderReference: z.string().optional(),
  uniqueTerminalId: z.string().optional(),
};

const cancelInputSchema = z.object({ ...modificationBase }).strict();

const cancelOrRefundInputSchema = z.object({ ...modificationBase }).strict();

const captureInputSchema = z
  .object({ ...modificationBase, modificationAmount: amountSchema.describe("The amount to capture.") })
  .strict();

const refundInputSchema = z
  .object({ ...modificationBase, modificationAmount: amountSchema.describe("The amount to refund.") })
  .strict();

const voidPendingRefundInputSchema = z
  .object({
    additionalData: additionalDataSchema.optional(),
    merchantAccount: z.string().min(1).describe("The merchant account that processes the payment."),
    modificationAmount: amountSchema.optional(),
    originalReference: z.string().optional(),
    reference: z.string().max(80).optional(),
    tenderReference: z.string().optional(),
    uniqueTerminalId: z.string().optional(),
  })
  .strict()
  .refine((input) => Boolean(input.originalReference || input.tenderReference), {
    message: "Provide either originalReference or tenderReference",
  });

/** Minimal structural contract for a Zod schema consumed by this server. */
export interface SafeParsable {
  safeParse(input: unknown): { success: true; data: unknown } | { success: false; error: { message: string } };
}

/** A tool exposed by the MCP server. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: SafeParsable;
  handler: (input: unknown, client?: PaymentClient) => Promise<unknown>;
}

function defineTool(tool: McpTool): McpTool {
  return tool;
}

/** Tool for POST /authorise. */
export const authoriseTool = defineTool({
  name: "payment_authorise",
  description:
    "Creates a payment with a unique pspReference and attempts to obtain an authorisation hold, returning the result code and refusal reason.",
  method: "POST",
  path: "/authorise",
  operationId: "post-authorise",
  inputSchema: authoriseInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = authoriseInputSchema.parse(input);
    return client.authorise(parsed);
  },
});

/** Tool for POST /authorise3d. */
export const authorise3dTool = defineTool({
  name: "payment_authorise3d",
  description:
    "Completes a payment authorisation for an authenticated 3D Secure session using the md and paResponse values returned by the card issuer.",
  method: "POST",
  path: "/authorise3d",
  operationId: "post-authorise3d",
  inputSchema: authorise3dInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = authorise3dInputSchema.parse(input);
    return client.authorise3d(parsed);
  },
});

/** Tool for POST /cancel. */
export const cancelTool = defineTool({
  name: "payment_cancel",
  description: "Cancels the authorisation hold on a payment and returns a unique reference for the request.",
  method: "POST",
  path: "/cancel",
  operationId: "post-cancel",
  inputSchema: cancelInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = cancelInputSchema.parse(input);
    return client.cancel(parsed);
  },
});

/** Tool for POST /cancelOrRefund. */
export const cancelOrRefundTool = defineTool({
  name: "payment_cancelOrRefund",
  description:
    "Cancels a payment that has not been captured yet, or refunds it when it has already been captured.",
  method: "POST",
  path: "/cancelOrRefund",
  operationId: "post-cancelOrRefund",
  inputSchema: cancelOrRefundInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = cancelOrRefundInputSchema.parse(input);
    return client.cancelOrRefund(parsed);
  },
});

/** Tool for POST /capture. */
export const captureTool = defineTool({
  name: "payment_capture",
  description: "Captures the authorisation hold on a payment, fully or partially, and returns a request reference.",
  method: "POST",
  path: "/capture",
  operationId: "post-capture",
  inputSchema: captureInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = captureInputSchema.parse(input);
    return client.capture(parsed);
  },
});

/** Tool for POST /refund. */
export const refundTool = defineTool({
  name: "payment_refund",
  description: "Refunds a payment that has previously been captured, fully or partially.",
  method: "POST",
  path: "/refund",
  operationId: "post-refund",
  inputSchema: refundInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = refundInputSchema.parse(input);
    return client.refund(parsed);
  },
});

/** Tool for POST /voidPendingRefund. */
export const voidPendingRefundTool = defineTool({
  name: "payment_voidPendingRefund",
  description:
    "Cancels an unreferenced refund request before it has been completed, identified by tenderReference or pspReference.",
  method: "POST",
  path: "/voidPendingRefund",
  operationId: "post-voidPendingRefund",
  inputSchema: voidPendingRefundInputSchema,
  handler: async (input, client = new PaymentClient()) => {
    const parsed = voidPendingRefundInputSchema.parse(input);
    return client.voidPendingRefund(parsed);
  },
});

/** All tools exposed by the Payment MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  authoriseTool,
  authorise3dTool,
  cancelTool,
  cancelOrRefundTool,
  captureTool,
  refundTool,
  voidPendingRefundTool,
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: PaymentClient): Promise<unknown> {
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
