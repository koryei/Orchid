/**
 * Semantic MCP server for the Adyen BinLookup API v50.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BinLookupClient,
  type CostEstimateRequest,
  type CostEstimateResponse,
  type ThreeDSAvailabilityRequest,
  type ThreeDSAvailabilityResponse,
} from "./client.js";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const merchantDetailsSchema = z
  .object({
    countryCode: z.string().length(2).optional().describe("Two-letter ISO 3166 country code of the card acceptor."),
    enrolledIn3DSecure: z.boolean().optional().describe("Whether the merchant is enrolled in 3D Secure."),
    mcc: z.string().optional().describe("Merchant category code."),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional().describe("Type of recurring contract."),
    recurringDetailName: z.string().optional().describe("Descriptive name for this recurring detail."),
    recurringExpiry: z
      .string()
      .optional()
      .describe("Date after which no further authorisations shall be performed."),
    recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
    tokenService: z
      .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
      .optional()
      .describe("Name of the token service."),
  })
  .strict();

const threeDSAvailabilityInputSchema = z
  .object({
    additionalData: z.record(z.string()).optional().describe("Extra data required for a particular request."),
    brands: z.array(z.string()).optional().describe("List of card brands."),
    cardNumber: z.string().optional().describe("Card number or BIN."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    recurringDetailReference: z.string().optional().describe("Recurring detail reference for a card."),
    shopperReference: z.string().optional().describe("Reference that uniquely identifies the shopper."),
  })
  .strict();

const costEstimateInputSchema = z
  .object({
    amount: amountSchema.describe("Transaction amount used as a base for the cost estimation."),
    assumptions: z
      .object({
        assume3DSecureAuthenticated: z
          .boolean()
          .optional()
          .describe("Cardholder expected to authorise via 3D Secure."),
        assumeLevel3Data: z.boolean().optional().describe("Transaction expected to have valid Level 3 data."),
        installments: z.number().int().optional().describe("Number of installments when non-zero."),
      })
      .strict()
      .optional()
      .describe("Assumptions for the expected transaction characteristics."),
    cardNumber: z.string().min(4).max(19).optional().describe("Card number for PCI compliant use cases."),
    encryptedCardNumber: z.string().optional().describe("Encrypted card data for non PCI-compliant use cases."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    merchantDetails: merchantDetailsSchema.optional().describe("Additional merchant details."),
    recurring: recurringSchema.optional().describe("Recurring settings for the payment."),
    selectedRecurringDetailReference: z
      .string()
      .optional()
      .describe("Recurring detail reference to use, or LATEST."),
    shopperInteraction: z
      .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
      .optional()
      .describe("Sales channel through which the shopper gives card details."),
    shopperReference: z.string().optional().describe("Reference that uniquely identifies the shopper."),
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
  handler: (input: Input, client?: BinLookupClient) => Promise<unknown>;
}

/** Tool for POST /get3dsAvailability. */
export const get3dsAvailabilityTool: McpTool<z.infer<typeof threeDSAvailabilityInputSchema>> = {
  name: "binlookup_get3dsAvailability",
  description:
    "Verifies whether 3D Secure is available for the specified BIN or card brand and returns 3D Secure 2 device fingerprinting keys.",
  method: "POST",
  path: "/get3dsAvailability",
  operationId: "post-get3dsAvailability",
  inputSchema: threeDSAvailabilityInputSchema,
  handler: async (input, client = new BinLookupClient()): Promise<ThreeDSAvailabilityResponse> =>
    client.get3dsAvailability(input as ThreeDSAvailabilityRequest),
};

/** Tool for POST /getCostEstimate. */
export const getCostEstimateTool: McpTool<z.infer<typeof costEstimateInputSchema>> = {
  name: "binlookup_getCostEstimate",
  description:
    "Pre-calculates interchange and scheme fee costs for a transaction and reports which surcharging policy is possible.",
  method: "POST",
  path: "/getCostEstimate",
  operationId: "post-getCostEstimate",
  inputSchema: costEstimateInputSchema,
  handler: async (input, client = new BinLookupClient()): Promise<CostEstimateResponse> =>
    client.getCostEstimate(input as CostEstimateRequest),
};

/** All tools exposed by the BinLookup MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
  get3dsAvailabilityTool as McpTool<unknown>,
  getCostEstimateTool as McpTool<unknown>,
];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(
  name: string,
  rawInput: unknown,
  client?: BinLookupClient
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
