/**
 * Semantic MCP server for the Adyen Stored Value API (v46).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  StoredValueServiceClient,
  type Amount,
  type SDKConfig,
  type StoredValueBalanceCheckRequest,
  type StoredValueBalanceCheckResponse,
  type StoredValueBalanceMergeRequest,
  type StoredValueBalanceMergeResponse,
  type StoredValueIssueRequest,
  type StoredValueIssueResponse,
  type StoredValueLoadRequest,
  type StoredValueLoadResponse,
  type StoredValueStatusChangeRequest,
  type StoredValueStatusChangeResponse,
  type StoredValueVoidRequest,
  type StoredValueVoidResponse,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO 4217 currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const paymentMethodSchema = z
  .record(z.string())
  .describe("Payment method type and its specific information.");

const shopperInteractionSchema = z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]);

const storeSchema = z.string().min(1).max(16).describe("The physical store for which the payment is processed.");

const referenceSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Reference that uniquely identifies the payment, maximum 80 characters.");

const merchantAccountSchema = z
  .string()
  .min(1)
  .describe("The merchant account identifier used to process the transaction.");

const storedValueBaseShape = {
  amount: amountSchema.optional().describe("The amount information for the transaction."),
  merchantAccount: merchantAccountSchema,
  paymentMethod: paymentMethodSchema,
  recurringDetailReference: z.string().optional(),
  reference: referenceSchema,
  shopperInteraction: shopperInteractionSchema.optional(),
  shopperReference: z.string().optional(),
  store: storeSchema.optional(),
};

export const changeStatusInput = z
  .object({
    ...storedValueBaseShape,
    status: z.enum(["active", "inactive"]).describe("The status you want to change to."),
  })
  .strict();

export const checkBalanceInput = z.object({ ...storedValueBaseShape }).strict();

export const issueInput = z.object({ ...storedValueBaseShape }).strict();

export const loadInput = z
  .object({
    ...storedValueBaseShape,
    amount: amountSchema.describe("The amount information for the transaction."),
    loadType: z.enum(["merchandiseReturn", "load"]).optional().describe("Type of load, defaults to load."),
  })
  .strict();

export const mergeBalanceInput = z
  .object({
    ...storedValueBaseShape,
    sourcePaymentMethod: paymentMethodSchema.describe(
      "Source payment method details; the type is inferred from the target payment method."
    ),
  })
  .strict();

export const voidTransactionInput = z
  .object({
    merchantAccount: merchantAccountSchema,
    originalReference: z.string().min(1).describe("The original pspReference of the payment to modify."),
    reference: z
      .string()
      .max(80)
      .optional()
      .describe("Your reference for the payment modification, maximum 80 characters."),
    store: storeSchema.optional(),
    tenderReference: z.string().optional().describe("The reference of the tender."),
    uniqueTerminalId: z.string().optional().describe("The unique ID of a POS terminal."),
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

function toAmount(amount: { currency: string; value: number }): Amount {
  return { currency: amount.currency, value: amount.value };
}

function baseRequest(parsed: {
  amount?: { currency: string; value: number };
  merchantAccount: string;
  paymentMethod: Record<string, string>;
  recurringDetailReference?: string;
  reference: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperReference?: string;
  store?: string;
}) {
  return {
    merchantAccount: parsed.merchantAccount,
    paymentMethod: parsed.paymentMethod,
    reference: parsed.reference,
    ...(parsed.amount ? { amount: toAmount(parsed.amount) } : {}),
    ...(parsed.recurringDetailReference ? { recurringDetailReference: parsed.recurringDetailReference } : {}),
    ...(parsed.shopperInteraction ? { shopperInteraction: parsed.shopperInteraction } : {}),
    ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
    ...(parsed.store ? { store: parsed.store } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new StoredValueServiceClient(config);
  return [
    {
      name: "changeStatus",
      description: "Changes the status of the provided payment method to active or inactive.",
      method: "POST",
      path: "/changeStatus",
      inputSchema: changeStatusInput,
      handler: async (input: unknown): Promise<StoredValueStatusChangeResponse> => {
        const parsed = changeStatusInput.parse(input);
        const body: StoredValueStatusChangeRequest = { ...baseRequest(parsed), status: parsed.status };
        return client.changeStatus(body);
      },
    },
    {
      name: "checkBalance",
      description: "Checks the balance of the provided payment method.",
      method: "POST",
      path: "/checkBalance",
      inputSchema: checkBalanceInput,
      handler: async (input: unknown): Promise<StoredValueBalanceCheckResponse> => {
        const parsed = checkBalanceInput.parse(input);
        const body: StoredValueBalanceCheckRequest = baseRequest(parsed);
        return client.checkBalance(body);
      },
    },
    {
      name: "issue",
      description: "Issues a new card of the given payment method.",
      method: "POST",
      path: "/issue",
      inputSchema: issueInput,
      handler: async (input: unknown): Promise<StoredValueIssueResponse> => {
        const parsed = issueInput.parse(input);
        const body: StoredValueIssueRequest = baseRequest(parsed);
        return client.issue(body);
      },
    },
    {
      name: "load",
      description: "Loads the payment method with the specified funds.",
      method: "POST",
      path: "/load",
      inputSchema: loadInput,
      handler: async (input: unknown): Promise<StoredValueLoadResponse> => {
        const parsed = loadInput.parse(input);
        const body: StoredValueLoadRequest = {
          ...baseRequest(parsed),
          amount: toAmount(parsed.amount),
          ...(parsed.loadType ? { loadType: parsed.loadType } : {}),
        };
        return client.load(body);
      },
    },
    {
      name: "mergeBalance",
      description: "Increases the target balance by the full amount left on the source payment method.",
      method: "POST",
      path: "/mergeBalance",
      inputSchema: mergeBalanceInput,
      handler: async (input: unknown): Promise<StoredValueBalanceMergeResponse> => {
        const parsed = mergeBalanceInput.parse(input);
        const body: StoredValueBalanceMergeRequest = {
          ...baseRequest(parsed),
          sourcePaymentMethod: parsed.sourcePaymentMethod,
        };
        return client.mergeBalance(body);
      },
    },
    {
      name: "voidTransaction",
      description: "Voids the referenced stored value transaction.",
      method: "POST",
      path: "/voidTransaction",
      inputSchema: voidTransactionInput,
      handler: async (input: unknown): Promise<StoredValueVoidResponse> => {
        const parsed = voidTransactionInput.parse(input);
        const body: StoredValueVoidRequest = {
          merchantAccount: parsed.merchantAccount,
          originalReference: parsed.originalReference,
          ...(parsed.reference ? { reference: parsed.reference } : {}),
          ...(parsed.store ? { store: parsed.store } : {}),
          ...(parsed.tenderReference ? { tenderReference: parsed.tenderReference } : {}),
          ...(parsed.uniqueTerminalId ? { uniqueTerminalId: parsed.uniqueTerminalId } : {}),
        };
        return client.voidTransaction(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
