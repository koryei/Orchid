/**
 * Semantic MCP server for the Adyen BinLookup API (v53).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BinLookupClient,
  type CostEstimateRequest,
  type CostEstimateResponse,
  type SDKConfig,
  type ThreeDSAvailabilityRequest,
  type ThreeDSAvailabilityResponse,
} from "./client.js";

export const AmountSchema = z
  .object({
    currency: z.string().min(3).max(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

export const CostEstimateAssumptionsSchema = z
  .object({
    assume3DSecureAuthenticated: z.boolean().optional(),
    assumeLevel3Data: z.boolean().optional(),
    installments: z.number().int().optional(),
  })
  .strict();

export const MerchantDetailsSchema = z
  .object({
    countryCode: z.string().min(2).max(2).optional(),
    enrolledIn3DSecure: z.boolean().optional(),
    mcc: z.string().optional(),
  })
  .strict();

export const RecurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

export const ThreeDSAvailabilityInputSchema = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    cardNumber: z.string().optional().describe("Card number or BIN."),
    brands: z.array(z.string()).optional().describe("List of brands."),
    additionalData: z.record(z.string()).optional(),
    recurringDetailReference: z.string().optional(),
    shopperReference: z.string().optional(),
  })
  .strict();

export const CostEstimateInputSchema = z
  .object({
    amount: AmountSchema.describe("Transaction amount used as the base for the cost estimation."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    assumptions: CostEstimateAssumptionsSchema.optional(),
    cardNumber: z.string().min(4).max(19).optional().describe("Card number (4-19 characters), no separators."),
    encryptedCardNumber: z.string().optional(),
    merchantDetails: MerchantDetailsSchema.optional(),
    recurring: RecurringSchema.optional(),
    selectedRecurringDetailReference: z.string().optional(),
    shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
    shopperReference: z.string().optional(),
  })
  .strict();

export type ThreeDSAvailabilityInput = z.infer<typeof ThreeDSAvailabilityInputSchema>;
export type CostEstimateInput = z.infer<typeof CostEstimateInputSchema>;

export interface MCPTool<Input> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Input>;
  readonly handler: (input: Input) => Promise<unknown>;
}

export function createMcpTools(client: BinLookupClient): readonly MCPTool<unknown>[] {
  const get3dsAvailability: MCPTool<ThreeDSAvailabilityInput> = {
    name: "get3dsAvailability",
    description:
      "Verifies whether 3D Secure is available for the specified BIN or card brand and returns device fingerprinting keys for 3D Secure 2.",
    method: "POST",
    path: "/get3dsAvailability",
    inputSchema: ThreeDSAvailabilityInputSchema,
    handler: (input) => {
      const request: ThreeDSAvailabilityRequest = { ...input };
      return client.get3dsAvailability(request) as Promise<ThreeDSAvailabilityResponse>;
    },
  };

  const getCostEstimate: MCPTool<CostEstimateInput> = {
    name: "getCostEstimate",
    description:
      "Pre-calculates interchange and scheme fee costs for a transaction, returning the estimated amount and the applicable surcharging policy.",
    method: "POST",
    path: "/getCostEstimate",
    inputSchema: CostEstimateInputSchema,
    handler: (input) => {
      const request: CostEstimateRequest = { ...input };
      return client.getCostEstimate(request) as Promise<CostEstimateResponse>;
    },
  };

  return [get3dsAvailability, getCostEstimate] as readonly MCPTool<unknown>[];
}

export const MCP_TOOLS: readonly MCPTool<unknown>[] = createMcpTools(new BinLookupClient());

export interface McpCallResult {
  readonly content: readonly { readonly type: "text"; readonly text: string }[];
  readonly isError?: boolean;
}

export async function callTool(
  tools: readonly MCPTool<unknown>[],
  name: string,
  rawInput: unknown
): Promise<McpCallResult> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  try {
    const result = await tool.handler(parsed.data);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

export function createMcpServer(config: SDKConfig = {}): {
  readonly tools: readonly MCPTool<unknown>[];
  readonly call: (name: string, input: unknown) => Promise<McpCallResult>;
} {
  const tools = createMcpTools(new BinLookupClient(config));
  return {
    tools,
    call: (name: string, input: unknown) => callTool(tools, name, input),
  };
}
