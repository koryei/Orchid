/**
 * Semantic MCP server for the Adyen BinLookup API (v54).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BinLookupClient,
  type CostEstimateRequest,
  type CostEstimateResponse,
  type SDKConfig,
  type ThreeDSAvailabilityRequest,
  type ThreeDSAvailabilityResponse,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).optional().describe("Three-character ISO currency code."),
    value: z.number().int().optional().describe("Amount in minor units."),
  })
  .strict();

const assumptionsSchema = z
  .object({
    assume3DSecureAuthenticated: z.boolean().optional(),
    assumeLevel3Data: z.boolean().optional(),
    installments: z.number().int().optional(),
  })
  .strict();

const merchantDetailsSchema = z
  .object({
    countryCode: z.string().length(2).optional(),
    enrolledIn3DSecure: z.boolean().optional(),
    mcc: z.string().optional(),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

export const threeDSAvailabilityInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    brands: z.array(z.string()).optional(),
    cardNumber: z.string().optional().describe("Card number or BIN."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    recurringDetailReference: z.string().optional(),
    shopperReference: z.string().optional(),
  })
  .strict();

export const costEstimateInput = z
  .object({
    amount: amountSchema.describe("Transaction amount used as a base for the cost estimation."),
    assumptions: assumptionsSchema.optional(),
    cardNumber: z.string().min(4).max(19).optional(),
    encryptedCardNumber: z.string().optional(),
    merchantAccount: z.string().min(1),
    merchantDetails: merchantDetailsSchema.optional(),
    recurring: recurringSchema.optional(),
    selectedRecurringDetailReference: z.string().optional(),
    shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
    shopperReference: z.string().optional(),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new BinLookupClient(config);
  return [
    {
      name: "get3dsAvailability",
      description: "Check whether 3D Secure is available for a given BIN or card brand.",
      method: "POST",
      path: "/get3dsAvailability",
      inputSchema: threeDSAvailabilityInput,
      handler: async (input: unknown): Promise<ThreeDSAvailabilityResponse> => {
        const parsed = threeDSAvailabilityInput.parse(input);
        const body: ThreeDSAvailabilityRequest = {
          merchantAccount: parsed.merchantAccount,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.brands ? { brands: parsed.brands } : {}),
          ...(parsed.cardNumber ? { cardNumber: parsed.cardNumber } : {}),
          ...(parsed.recurringDetailReference ? { recurringDetailReference: parsed.recurringDetailReference } : {}),
          ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
        };
        return client.get3dsAvailability(body);
      },
    },
    {
      name: "getCostEstimate",
      description: "Pre-calculate interchange and scheme fee costs for a prospective transaction.",
      method: "POST",
      path: "/getCostEstimate",
      inputSchema: costEstimateInput,
      handler: async (input: unknown): Promise<CostEstimateResponse> => {
        const parsed = costEstimateInput.parse(input);
        const body: CostEstimateRequest = {
          amount: parsed.amount,
          merchantAccount: parsed.merchantAccount,
          ...(parsed.assumptions ? { assumptions: parsed.assumptions } : {}),
          ...(parsed.cardNumber ? { cardNumber: parsed.cardNumber } : {}),
          ...(parsed.encryptedCardNumber ? { encryptedCardNumber: parsed.encryptedCardNumber } : {}),
          ...(parsed.merchantDetails ? { merchantDetails: parsed.merchantDetails } : {}),
          ...(parsed.recurring ? { recurring: parsed.recurring } : {}),
          ...(parsed.selectedRecurringDetailReference
            ? { selectedRecurringDetailReference: parsed.selectedRecurringDetailReference }
            : {}),
          ...(parsed.shopperInteraction ? { shopperInteraction: parsed.shopperInteraction } : {}),
          ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
        };
        return client.getCostEstimate(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
