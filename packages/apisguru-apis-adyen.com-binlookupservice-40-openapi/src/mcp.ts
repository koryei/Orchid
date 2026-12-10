import { z } from "zod";
import { BinLookupClient, type BinLookupClientConfig } from "./client.js";
import type { CostEstimateResponse, ThreeDSAvailabilityResponse } from "./types.js";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO 4217 currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const merchantDetailsSchema = z
  .object({
    countryCode: z.string().length(2).optional().describe("Two-letter ISO 3166 country code of the card acceptor."),
    enrolledIn3DSecure: z.boolean().optional().describe("Whether the merchant is enrolled in 3D Secure."),
    mcc: z.string().optional().describe("Four digit merchant category code."),
  })
  .strict();

const costEstimateAssumptionsSchema = z
  .object({
    assume3DSecureAuthenticated: z.boolean().optional().describe("Assume the cardholder authenticates via 3D Secure."),
    assumeLevel3Data: z.boolean().optional().describe("Assume the transaction carries valid Level 3 data."),
    installments: z.number().int().optional().describe("Number of installments, when greater than zero."),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional().describe("Type of recurring contract."),
    recurringDetailName: z.string().optional().describe("Descriptive name for this recurring detail."),
    recurringExpiry: z.string().optional().describe("Date after which no further authorisations are performed."),
    recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
    tokenService: z
      .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
      .optional()
      .describe("Token service that stores the recurring detail."),
  })
  .strict();

/** Strict input schema of the `get3dsAvailability` MCP tool. */
export const threeDSAvailabilityInputSchema = z
  .object({
    additionalData: z.record(z.string()).optional().describe("Extra key/value data required for this request."),
    brands: z.array(z.string()).optional().describe("Card brands to check."),
    cardNumber: z.string().optional().describe("Card number or BIN."),
    merchantAccount: z.string().min(1).describe("Merchant account identifier."),
    recurringDetailReference: z.string().optional().describe("Recurring detail reference corresponding to a card."),
    shopperReference: z.string().optional().describe("Unique shopper reference."),
  })
  .strict();

/** Strict input schema of the `getCostEstimate` MCP tool. */
export const costEstimateInputSchema = z
  .object({
    amount: amountSchema.describe("Transaction amount used as the base for the estimate."),
    assumptions: costEstimateAssumptionsSchema
      .optional()
      .describe("Assumptions about the expected characteristics of the transaction."),
    cardNumber: z.string().min(4).max(19).optional().describe("Card number for PCI compliant integrations."),
    encryptedCardNumber: z.string().optional().describe("Encrypted card number for non PCI compliant integrations."),
    merchantAccount: z.string().min(1).describe("Merchant account identifier processing the transaction."),
    merchantDetails: merchantDetailsSchema.optional().describe("Additional merchant data."),
    recurring: recurringSchema.optional().describe("Recurring settings for tokenized payments."),
    selectedRecurringDetailReference: z
      .string()
      .optional()
      .describe("Stored recurring detail reference, or LATEST."),
    shopperInteraction: z
      .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
      .optional()
      .describe("Sales channel the shopper is using."),
    shopperReference: z.string().optional().describe("Unique shopper reference, required for recurring payments."),
  })
  .strict();

/** A semantic MCP tool: metadata, a strict Zod input schema and an executable handler. */
export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput, client: BinLookupClient) => Promise<TOutput>;
}

const get3dsAvailabilityTool: McpTool<z.infer<typeof threeDSAvailabilityInputSchema>, ThreeDSAvailabilityResponse> = {
  name: "get3dsAvailability",
  description: "Check whether 3D Secure is available for a BIN or card brand and return device fingerprinting keys.",
  method: "POST",
  path: "/get3dsAvailability",
  operationId: "post-get3dsAvailability",
  inputSchema: threeDSAvailabilityInputSchema,
  handler: (input, client) => client.get3dsAvailability(input),
};

const getCostEstimateTool: McpTool<z.infer<typeof costEstimateInputSchema>, CostEstimateResponse> = {
  name: "getCostEstimate",
  description: "Pre-calculate interchange and scheme fee costs for a card transaction.",
  method: "POST",
  path: "/getCostEstimate",
  operationId: "post-getCostEstimate",
  inputSchema: costEstimateInputSchema,
  handler: (input, client) => client.getCostEstimate(input),
};

/** Every MCP tool exposed by the BinLookup server, covering 100% of OpenAPI operations. */
export const MCP_TOOLS = [get3dsAvailabilityTool, getCostEstimateTool] as const;

/** Look up an MCP tool by its operation name. */
export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return (MCP_TOOLS as readonly McpTool<unknown, unknown>[]).find((tool) => tool.name === name);
}

/** Result of a single MCP tool invocation. */
export interface McpCallResult<TOutput> {
  readonly content: Array<{ type: "json"; json: TOutput }>;
}

/** Minimal semantic MCP server executing the BinLookup tools against the SDK client. */
export class BinLookupMcpServer {
  private readonly client: BinLookupClient;

  constructor(config: BinLookupClientConfig = {}) {
    this.client = new BinLookupClient(config);
  }

  /** Names of the tools this server exposes. */
  listTools(): Array<{ name: string; description: string; method: string; path: string }> {
    return MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      method: tool.method,
      path: tool.path,
    }));
  }

  /** Validate the input against the tool's strict schema and execute its handler. */
  async callTool<TOutput>(name: string, input: unknown): Promise<McpCallResult<TOutput>> {
    const tool = findTool(name);
    if (!tool) {
      throw new Error(`Unknown MCP tool: ${name}`);
    }
    const parsed = tool.inputSchema.parse(input);
    const json = (await tool.handler(parsed, this.client)) as TOutput;
    return { content: [{ type: "json", json }] };
  }
}
