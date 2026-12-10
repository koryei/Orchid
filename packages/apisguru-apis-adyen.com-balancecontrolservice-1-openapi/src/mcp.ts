/**
 * Semantic MCP server for the Adyen Balance Control API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BalanceControlClient,
  type BalanceTransferRequest,
  type BalanceTransferResponse,
  type SDKConfig,
} from "./client";

const amountSchema = z
  .object({
    currency: z
      .string()
      .length(3)
      .describe("The three-character ISO currency code, for example EUR."),
    value: z
      .number()
      .int()
      .describe("The amount of the transfer in minor units, for example 50000 for EUR 500.00."),
  })
  .strict();

const transferTypeSchema = z.enum(["tax", "fee", "terminalSale", "credit", "debit", "adjustment"]);

export const balanceTransferInput = z
  .object({
    amount: amountSchema.describe("The amount of the transfer in minor units."),
    description: z
      .string()
      .max(140)
      .optional()
      .describe("A human-readable description for the transfer, alphanumeric characters and hyphens."),
    fromMerchant: z.string().min(1).describe("The unique identifier of the source merchant account."),
    reference: z
      .string()
      .max(80)
      .optional()
      .describe("A reference for the balance transfer; Adyen generates one when omitted."),
    toMerchant: z.string().min(1).describe("The unique identifier of the destination merchant account."),
    type: transferTypeSchema.describe(
      "The type of balance transfer: tax, fee, terminalSale, credit, debit, or adjustment."
    ),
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
  const client = new BalanceControlClient(config);
  return [
    {
      name: "balanceTransfer",
      description:
        "Starts a balance transfer between merchant accounts belonging to the same company account and legal entity.",
      method: "POST",
      path: "/balanceTransfer",
      inputSchema: balanceTransferInput,
      handler: async (input: unknown): Promise<BalanceTransferResponse> => {
        const parsed = balanceTransferInput.parse(input);
        const body: BalanceTransferRequest = {
          amount: parsed.amount,
          fromMerchant: parsed.fromMerchant,
          toMerchant: parsed.toMerchant,
          type: parsed.type,
          ...(parsed.description !== undefined ? { description: parsed.description } : {}),
          ...(parsed.reference !== undefined ? { reference: parsed.reference } : {}),
        };
        return client.balanceTransfer(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
