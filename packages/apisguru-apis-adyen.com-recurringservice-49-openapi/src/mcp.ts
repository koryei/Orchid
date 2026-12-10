/**
 * Semantic MCP server for the Adyen Recurring API (v49).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringClient,
  type CreatePermitRequest,
  type CreatePermitResult,
  type DisableRequest,
  type DisableResult,
  type NotifyShopperRequest,
  type NotifyShopperResult,
  type RecurringDetailsRequest,
  type RecurringDetailsResult,
  type SDKConfig,
  type ScheduleAccountUpdaterRequest,
  type ScheduleAccountUpdaterResult,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).optional().describe("Three-character ISO currency code."),
    value: z.number().int().optional().describe("Amount in minor units."),
  })
  .strict();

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

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const permitRestrictionSchema = z
  .object({
    maxAmount: amountSchema.optional(),
    singleTransactionLimit: amountSchema.optional(),
    singleUse: z.boolean().optional(),
  })
  .strict();

const permitSchema = z
  .object({
    partnerId: z.string().optional(),
    profileReference: z.string().optional(),
    restriction: permitRestrictionSchema.optional(),
    resultKey: z.string().optional(),
    validTillDate: z.string().optional().describe("ISO date-time expiry for this permit."),
  })
  .strict();

export const createPermitInput = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    permits: z.array(permitSchema).min(1).describe("The permits to create for this recurring contract."),
    recurringDetailReference: z.string().min(1).describe("The recurring contract the new permits will use."),
    shopperReference: z.string().min(1).describe("Unique shopper reference."),
  })
  .strict();

export const disableInput = z
  .object({
    contract: z.string().optional().describe("Comma-separated contract types, e.g. ONECLICK,RECURRING."),
    merchantAccount: z.string().min(1),
    recurringDetailReference: z.string().optional(),
    shopperReference: z.string().min(1),
  })
  .strict();

export const listRecurringDetailsInput = z
  .object({
    merchantAccount: z.string().min(1),
    recurring: recurringSchema.optional(),
    shopperReference: z.string().min(1),
  })
  .strict();

export const notifyShopperInput = z
  .object({
    amount: amountSchema.describe("The amount of the upcoming payment."),
    billingDate: z.string().optional().describe("Date of the debit in YYYY-MM-DD format."),
    billingSequenceNumber: z.string().optional(),
    displayedReference: z.string().optional(),
    merchantAccount: z.string().min(1),
    recurringDetailReference: z.string().optional(),
    reference: z.string().min(1).describe("Pre-debit notification reference sent by the merchant."),
    shopperReference: z.string().min(1),
    storedPaymentMethodId: z.string().optional(),
  })
  .strict();

export const scheduleAccountUpdaterInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    card: cardSchema.optional(),
    merchantAccount: z.string().min(1),
    reference: z.string().min(1),
    selectedRecurringDetailReference: z.string().optional(),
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
  const client = new RecurringClient(config);
  return [
    {
      name: "createPermit",
      description: "Create new permits linked to a recurring contract, with optional restrictions.",
      method: "POST",
      path: "/createPermit",
      inputSchema: createPermitInput,
      handler: async (input: unknown): Promise<CreatePermitResult> => {
        const parsed = createPermitInput.parse(input);
        const body: CreatePermitRequest = {
          merchantAccount: parsed.merchantAccount,
          permits: parsed.permits,
          recurringDetailReference: parsed.recurringDetailReference,
          shopperReference: parsed.shopperReference,
        };
        return client.createPermit(body);
      },
    },
    {
      name: "disable",
      description: "Disable stored payment details so a shopper is no longer charged for that recurring detail.",
      method: "POST",
      path: "/disable",
      inputSchema: disableInput,
      handler: async (input: unknown): Promise<DisableResult> => {
        const parsed = disableInput.parse(input);
        const body: DisableRequest = {
          merchantAccount: parsed.merchantAccount,
          shopperReference: parsed.shopperReference,
          ...(parsed.contract ? { contract: parsed.contract } : {}),
          ...(parsed.recurringDetailReference ? { recurringDetailReference: parsed.recurringDetailReference } : {}),
        };
        return client.disable(body);
      },
    },
    {
      name: "listRecurringDetails",
      description: "List the stored payment details available for a shopper's recurring contract.",
      method: "POST",
      path: "/listRecurringDetails",
      inputSchema: listRecurringDetailsInput,
      handler: async (input: unknown): Promise<RecurringDetailsResult> => {
        const parsed = listRecurringDetailsInput.parse(input);
        const body: RecurringDetailsRequest = {
          merchantAccount: parsed.merchantAccount,
          shopperReference: parsed.shopperReference,
          ...(parsed.recurring ? { recurring: parsed.recurring } : {}),
        };
        return client.listRecurringDetails(body);
      },
    },
    {
      name: "notifyShopper",
      description: "Ask the issuer to notify the shopper about an upcoming recurring payment.",
      method: "POST",
      path: "/notifyShopper",
      inputSchema: notifyShopperInput,
      handler: async (input: unknown): Promise<NotifyShopperResult> => {
        const parsed = notifyShopperInput.parse(input);
        const body: NotifyShopperRequest = {
          amount: parsed.amount,
          merchantAccount: parsed.merchantAccount,
          reference: parsed.reference,
          shopperReference: parsed.shopperReference,
          ...(parsed.billingDate ? { billingDate: parsed.billingDate } : {}),
          ...(parsed.billingSequenceNumber ? { billingSequenceNumber: parsed.billingSequenceNumber } : {}),
          ...(parsed.displayedReference ? { displayedReference: parsed.displayedReference } : {}),
          ...(parsed.recurringDetailReference ? { recurringDetailReference: parsed.recurringDetailReference } : {}),
          ...(parsed.storedPaymentMethodId ? { storedPaymentMethodId: parsed.storedPaymentMethodId } : {}),
        };
        return client.notifyShopper(body);
      },
    },
    {
      name: "scheduleAccountUpdater",
      description: "Schedule running the Account Updater using card data or a stored recurring detail.",
      method: "POST",
      path: "/scheduleAccountUpdater",
      inputSchema: scheduleAccountUpdaterInput,
      handler: async (input: unknown): Promise<ScheduleAccountUpdaterResult> => {
        const parsed = scheduleAccountUpdaterInput.parse(input);
        const body: ScheduleAccountUpdaterRequest = {
          merchantAccount: parsed.merchantAccount,
          reference: parsed.reference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.card ? { card: parsed.card } : {}),
          ...(parsed.selectedRecurringDetailReference
            ? { selectedRecurringDetailReference: parsed.selectedRecurringDetailReference }
            : {}),
          ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
        };
        return client.scheduleAccountUpdater(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
