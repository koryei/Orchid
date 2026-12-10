/**
 * Semantic MCP server for the Adyen Payment API v30.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PaymentClient,
  type AdjustAuthorisationRequest,
  type CancelOrRefundRequest,
  type CancelRequest,
  type CaptureRequest,
  type ModificationResult,
  type PaymentRequest,
  type PaymentRequest3d,
  type PaymentResult,
  type RefundRequest,
  type TechnicalCancelRequest,
  type VoidPendingRefundRequest,
} from "./client.js";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const additionalDataSchema = z
  .record(z.string())
  .optional()
  .describe("Extra key/value data required for a particular request.");

const modificationBase = {
  additionalData: additionalDataSchema,
  merchantAccount: z.string().min(1).describe("The merchant account used to process the payment."),
  originalMerchantReference: z.string().optional().describe("The original merchant reference to cancel."),
  reference: z.string().optional().describe("Your reference for the payment modification."),
  tenderReference: z.string().optional().describe("Transaction reference provided by the PED."),
  uniqueTerminalId: z.string().optional().describe("Unique terminal ID for the PED."),
};

const amountRequiredSchema = amountSchema.describe("The amount that needs to be modified.");

const adjustAuthorisationInputSchema = z
  .object({
    ...modificationBase,
    modificationAmount: amountRequiredSchema,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

const authoriseInputSchema = z
  .object({
    additionalAmount: amountSchema.optional().describe("Amount used for BIN or card verification requests."),
    additionalData: additionalDataSchema,
    amount: amountSchema.describe("The amount information for the transaction."),
    billingAddress: z
      .object({
        city: z.string().optional(),
        country: z.string().optional(),
        houseNumberOrName: z.string().optional(),
        postalCode: z.string().optional(),
        stateOrProvince: z.string().optional(),
        street: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("The address where to send the invoice."),
    browserInfo: z
      .object({
        acceptHeader: z.string().min(1).describe("The accept header value of the shopper's browser."),
        userAgent: z.string().min(1).describe("The user agent value of the shopper's browser."),
      })
      .strict()
      .optional()
      .describe("The shopper's browser information."),
    captureDelayHours: z.number().int().optional().describe("Hours between authorisation and auto-capture."),
    card: z
      .object({
        cvc: z.string().optional(),
        expiryMonth: z.string().optional(),
        expiryYear: z.string().optional(),
        holderName: z.string().optional(),
        number: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("A container for card data."),
    dateOfBirth: z.string().optional().describe("The shopper's date of birth (YYYY-MM-DD)."),
    deliveryDate: z.string().optional().describe("The date and time the goods should be delivered."),
    deviceFingerprint: z.string().optional().describe("The shopper's device fingerprint."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    merchantOrderReference: z.string().optional().describe("Links multiple transactions for reporting."),
    metadata: z.record(z.string()).optional().describe("Metadata entries, maximum 20 key/value pairs."),
    recurring: z
      .object({
        contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
        recurringDetailName: z.string().optional(),
        tokenService: z
          .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
          .optional(),
      })
      .strict()
      .optional()
      .describe("The recurring settings for the payment."),
    recurringProcessingModel: z
      .enum(["CardOnFile", "Subscription", "UnscheduledCardOnFile"])
      .optional()
      .describe("Defines a recurring payment type."),
    reference: z.string().min(1).describe("The reference to uniquely identify a payment."),
    selectedBrand: z.string().optional().describe("Brand used to process the transaction."),
    selectedRecurringDetailReference: z.string().optional().describe("Recurring detail reference, or LATEST."),
    shopperEmail: z.string().optional().describe("The shopper's email address."),
    shopperIP: z.string().optional().describe("The shopper's IP address."),
    shopperInteraction: z
      .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
      .optional()
      .describe("The sales channel of the shopper."),
    shopperReference: z.string().optional().describe("Your reference that uniquely identifies the shopper."),
  })
  .strict();

const authorise3dInputSchema = z
  .object({
    additionalData: additionalDataSchema,
    amount: amountSchema.optional().describe("The amount information for the transaction."),
    md: z.string().min(1).describe("The payment session identifier returned by the card issuer."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    paResponse: z.string().min(1).describe("Payment authorisation response returned by the card issuer."),
    reference: z.string().optional().describe("The reference to uniquely identify a payment."),
    shopperIP: z.string().optional().describe("The shopper's IP address."),
  })
  .strict();

const cancelInputSchema = z
  .object({
    ...modificationBase,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

const cancelOrRefundInputSchema = z
  .object({
    ...modificationBase,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

const captureInputSchema = z
  .object({
    ...modificationBase,
    modificationAmount: amountRequiredSchema,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

const refundInputSchema = z
  .object({
    ...modificationBase,
    modificationAmount: amountRequiredSchema,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
  })
  .strict();

const technicalCancelInputSchema = z
  .object({
    ...modificationBase,
    originalMerchantReference: z.string().min(1).describe("The original merchant reference to cancel."),
  })
  .strict();

const voidPendingRefundInputSchema = z
  .object({
    ...modificationBase,
    originalReference: z.string().optional().describe("The original pspReference of the refund to void."),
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
  handler: (input: Input, client?: PaymentClient) => Promise<unknown>;
}

/** Tool for POST /adjustAuthorisation. */
export const adjustAuthorisationTool: McpTool<z.infer<typeof adjustAuthorisationInputSchema>> = {
  name: "payment_adjustAuthorisation",
  description: "Increases or decreases the authorised amount after the initial authorisation took place.",
  method: "POST",
  path: "/adjustAuthorisation",
  operationId: "post-adjustAuthorisation",
  inputSchema: adjustAuthorisationInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.adjustAuthorisation(input as AdjustAuthorisationRequest),
};

/** Tool for POST /authorise. */
export const authoriseTool: McpTool<z.infer<typeof authoriseInputSchema>> = {
  name: "payment_authorise",
  description: "Creates a payment with a unique pspReference and attempts to obtain an authorisation hold.",
  method: "POST",
  path: "/authorise",
  operationId: "post-authorise",
  inputSchema: authoriseInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<PaymentResult> =>
    client.authorise(input as PaymentRequest),
};

/** Tool for POST /authorise3d. */
export const authorise3dTool: McpTool<z.infer<typeof authorise3dInputSchema>> = {
  name: "payment_authorise3d",
  description: "Completes the payment authorisation for an authenticated 3D Secure session.",
  method: "POST",
  path: "/authorise3d",
  operationId: "post-authorise3d",
  inputSchema: authorise3dInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<PaymentResult> =>
    client.authorise3d(input as PaymentRequest3d),
};

/** Tool for POST /cancel. */
export const cancelTool: McpTool<z.infer<typeof cancelInputSchema>> = {
  name: "payment_cancel",
  description: "Cancels the authorisation hold on a payment and returns a unique reference for the request.",
  method: "POST",
  path: "/cancel",
  operationId: "post-cancel",
  inputSchema: cancelInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.cancel(input as CancelRequest),
};

/** Tool for POST /cancelOrRefund. */
export const cancelOrRefundTool: McpTool<z.infer<typeof cancelOrRefundInputSchema>> = {
  name: "payment_cancelOrRefund",
  description: "Cancels a payment that is not captured yet, or refunds it when it has already been captured.",
  method: "POST",
  path: "/cancelOrRefund",
  operationId: "post-cancelOrRefund",
  inputSchema: cancelOrRefundInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.cancelOrRefund(input as CancelOrRefundRequest),
};

/** Tool for POST /capture. */
export const captureTool: McpTool<z.infer<typeof captureInputSchema>> = {
  name: "payment_capture",
  description: "Captures the authorisation hold on a payment, fully or partially.",
  method: "POST",
  path: "/capture",
  operationId: "post-capture",
  inputSchema: captureInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.capture(input as CaptureRequest),
};

/** Tool for POST /refund. */
export const refundTool: McpTool<z.infer<typeof refundInputSchema>> = {
  name: "payment_refund",
  description: "Refunds a captured payment, fully or partially.",
  method: "POST",
  path: "/refund",
  operationId: "post-refund",
  inputSchema: refundInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.refund(input as RefundRequest),
};

/** Tool for POST /technicalCancel. */
export const technicalCancelTool: McpTool<z.infer<typeof technicalCancelInputSchema>> = {
  name: "payment_technicalCancel",
  description: "Cancels a payment when the PSP reference of the original payment is not available.",
  method: "POST",
  path: "/technicalCancel",
  operationId: "post-technicalCancel",
  inputSchema: technicalCancelInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.technicalCancel(input as TechnicalCancelRequest),
};

/** Tool for POST /voidPendingRefund. */
export const voidPendingRefundTool: McpTool<z.infer<typeof voidPendingRefundInputSchema>> = {
  name: "payment_voidPendingRefund",
  description: "Cancels an unreferenced refund request before it has been completed.",
  method: "POST",
  path: "/voidPendingRefund",
  operationId: "post-voidPendingRefund",
  inputSchema: voidPendingRefundInputSchema,
  handler: async (input, client = new PaymentClient()): Promise<ModificationResult> =>
    client.voidPendingRefund(input as VoidPendingRefundRequest),
};

/** All tools exposed by the Payment MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
  adjustAuthorisationTool as McpTool<unknown>,
  authoriseTool as McpTool<unknown>,
  authorise3dTool as McpTool<unknown>,
  cancelTool as McpTool<unknown>,
  cancelOrRefundTool as McpTool<unknown>,
  captureTool as McpTool<unknown>,
  refundTool as McpTool<unknown>,
  technicalCancelTool as McpTool<unknown>,
  voidPendingRefundTool as McpTool<unknown>,
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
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
