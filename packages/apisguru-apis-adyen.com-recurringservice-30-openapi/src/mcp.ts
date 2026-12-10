/**
 * Semantic MCP server for the Adyen Recurring API (v30).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecurringClient,
  type Address,
  type Amount,
  type BankAccount,
  type Card,
  type DisableRequest,
  type DisableResult,
  type Name,
  type NotifyShopperRequest,
  type NotifyShopperResult,
  type Recurring,
  type RecurringDetail,
  type RecurringDetailsRequest,
  type RecurringDetailsResult,
  type SDKConfig,
  type ScheduleAccountUpdaterRequest,
  type ScheduleAccountUpdaterResult,
  type TokenDetails,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string(),
    country: z.string(),
    houseNumberOrName: z.string(),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string(),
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

const cardSchema = z
  .object({
    cvc: z.string().max(20).optional(),
    expiryMonth: z.string().max(2).optional(),
    expiryYear: z.string().length(4).optional(),
    holderName: z.string().max(50).optional(),
    issueNumber: z.string().max(2).optional(),
    number: z.string().min(4).max(19).optional(),
    startMonth: z.string().max(2).optional(),
    startYear: z.string().length(4).optional(),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string(),
    lastName: z.string(),
  })
  .strict();

const tokenDetailsSchema = z
  .object({
    tokenData: z.record(z.string()).optional(),
    tokenDataType: z.string().optional(),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const recurringDetailSchema = z
  .object({
    recurringDetailReference: z.string(),
    variant: z.string(),
    additionalData: z.record(z.string()).optional(),
    alias: z.string().optional(),
    aliasType: z.string().optional(),
    bank: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    contractTypes: z.array(z.string()).optional(),
    creationDate: z.string().optional(),
    firstPspReference: z.string().optional(),
    name: z.string().optional(),
    paymentMethodVariant: z.string().optional(),
    shopperName: nameSchema.optional(),
    socialSecurityNumber: z.string().optional(),
    tokenDetails: tokenDetailsSchema.optional(),
  })
  .strict();

export const disableInput = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    shopperReference: z.string().min(1).describe("Reference uniquely identifying the shopper."),
    contract: z.string().optional().describe("Comma-separated contract types to disable (ONECLICK, RECURRING, PAYOUT)."),
    recurringDetailReference: z
      .string()
      .optional()
      .describe("Recurring detail to disable; when omitted the whole contract is disabled."),
  })
  .strict();

export const listRecurringDetailsInput = z
  .object({
    merchantAccount: z.string().min(1),
    shopperReference: z.string().min(1),
    recurring: recurringSchema.optional(),
  })
  .strict();

export const notifyShopperInput = z
  .object({
    amount: amountSchema,
    merchantAccount: z.string().min(1),
    reference: z.string().min(1),
    shopperReference: z.string().min(1),
    billingDate: z.string().optional().describe("Date of the upcoming debit in YYYY-MM-DD format."),
    billingSequenceNumber: z.string().optional(),
    displayedReference: z.string().optional(),
    recurringDetailReference: z.string().optional(),
    storedPaymentMethodId: z.string().optional(),
  })
  .strict();

export const scheduleAccountUpdaterInput = z
  .object({
    merchantAccount: z.string().min(1),
    reference: z.string().min(1),
    additionalData: z.record(z.string()).optional(),
    card: cardSchema.optional(),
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

function toAddress(value: z.infer<typeof addressSchema>): Address {
  return {
    city: value.city,
    country: value.country,
    houseNumberOrName: value.houseNumberOrName,
    postalCode: value.postalCode,
    street: value.street,
    ...(value.stateOrProvince !== undefined ? { stateOrProvince: value.stateOrProvince } : {}),
  };
}

function toBankAccount(value: z.infer<typeof bankAccountSchema>): BankAccount {
  const out: BankAccount = {};
  if (value.bankAccountNumber !== undefined) out.bankAccountNumber = value.bankAccountNumber;
  if (value.bankCity !== undefined) out.bankCity = value.bankCity;
  if (value.bankLocationId !== undefined) out.bankLocationId = value.bankLocationId;
  if (value.bankName !== undefined) out.bankName = value.bankName;
  if (value.bic !== undefined) out.bic = value.bic;
  if (value.countryCode !== undefined) out.countryCode = value.countryCode;
  if (value.iban !== undefined) out.iban = value.iban;
  if (value.ownerName !== undefined) out.ownerName = value.ownerName;
  if (value.taxId !== undefined) out.taxId = value.taxId;
  return out;
}

function toCard(value: z.infer<typeof cardSchema>): Card {
  const out: Card = {};
  if (value.cvc !== undefined) out.cvc = value.cvc;
  if (value.expiryMonth !== undefined) out.expiryMonth = value.expiryMonth;
  if (value.expiryYear !== undefined) out.expiryYear = value.expiryYear;
  if (value.holderName !== undefined) out.holderName = value.holderName;
  if (value.issueNumber !== undefined) out.issueNumber = value.issueNumber;
  if (value.number !== undefined) out.number = value.number;
  if (value.startMonth !== undefined) out.startMonth = value.startMonth;
  if (value.startYear !== undefined) out.startYear = value.startYear;
  return out;
}

function toName(value: z.infer<typeof nameSchema>): Name {
  return { firstName: value.firstName, lastName: value.lastName };
}

function toTokenDetails(value: z.infer<typeof tokenDetailsSchema>): TokenDetails {
  return {
    ...(value.tokenData !== undefined ? { tokenData: value.tokenData } : {}),
    ...(value.tokenDataType !== undefined ? { tokenDataType: value.tokenDataType } : {}),
  };
}

function toRecurring(value: z.infer<typeof recurringSchema>): Recurring {
  return {
    ...(value.contract !== undefined ? { contract: value.contract } : {}),
    ...(value.recurringDetailName !== undefined ? { recurringDetailName: value.recurringDetailName } : {}),
    ...(value.tokenService !== undefined ? { tokenService: value.tokenService } : {}),
  };
}

function toAmount(value: z.infer<typeof amountSchema>): Amount {
  return { currency: value.currency, value: value.value };
}

function toRecurringDetail(value: z.infer<typeof recurringDetailSchema>): RecurringDetail {
  return {
    recurringDetailReference: value.recurringDetailReference,
    variant: value.variant,
    ...(value.additionalData !== undefined ? { additionalData: value.additionalData } : {}),
    ...(value.alias !== undefined ? { alias: value.alias } : {}),
    ...(value.aliasType !== undefined ? { aliasType: value.aliasType } : {}),
    ...(value.bank !== undefined ? { bank: toBankAccount(value.bank) } : {}),
    ...(value.billingAddress !== undefined ? { billingAddress: toAddress(value.billingAddress) } : {}),
    ...(value.card !== undefined ? { card: toCard(value.card) } : {}),
    ...(value.contractTypes !== undefined ? { contractTypes: value.contractTypes } : {}),
    ...(value.creationDate !== undefined ? { creationDate: value.creationDate } : {}),
    ...(value.firstPspReference !== undefined ? { firstPspReference: value.firstPspReference } : {}),
    ...(value.name !== undefined ? { name: value.name } : {}),
    ...(value.paymentMethodVariant !== undefined ? { paymentMethodVariant: value.paymentMethodVariant } : {}),
    ...(value.shopperName !== undefined ? { shopperName: toName(value.shopperName) } : {}),
    ...(value.socialSecurityNumber !== undefined ? { socialSecurityNumber: value.socialSecurityNumber } : {}),
    ...(value.tokenDetails !== undefined ? { tokenDetails: toTokenDetails(value.tokenDetails) } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new RecurringClient(config);
  return [
    {
      name: "disable",
      description: "Disable stored payment details so a shopper is no longer charged for a recurring detail ID.",
      method: "POST",
      path: "/disable",
      inputSchema: disableInput,
      handler: async (input: unknown): Promise<DisableResult> => {
        const parsed = disableInput.parse(input);
        const body: DisableRequest = {
          merchantAccount: parsed.merchantAccount,
          shopperReference: parsed.shopperReference,
          ...(parsed.contract !== undefined ? { contract: parsed.contract } : {}),
          ...(parsed.recurringDetailReference !== undefined
            ? { recurringDetailReference: parsed.recurringDetailReference }
            : {}),
        };
        return client.disable(body);
      },
    },
    {
      name: "listRecurringDetails",
      description: "List the stored payment details for a shopper so they can be reused for future payments.",
      method: "POST",
      path: "/listRecurringDetails",
      inputSchema: listRecurringDetailsInput,
      handler: async (input: unknown): Promise<RecurringDetailsResult> => {
        const parsed = listRecurringDetailsInput.parse(input);
        const body: RecurringDetailsRequest = {
          merchantAccount: parsed.merchantAccount,
          shopperReference: parsed.shopperReference,
          ...(parsed.recurring !== undefined ? { recurring: toRecurring(parsed.recurring) } : {}),
        };
        return client.listRecurringDetails(body);
      },
    },
    {
      name: "notifyShopper",
      description: "Ask the issuer to notify the shopper about an upcoming recurring payment before it is debited.",
      method: "POST",
      path: "/notifyShopper",
      inputSchema: notifyShopperInput,
      handler: async (input: unknown): Promise<NotifyShopperResult> => {
        const parsed = notifyShopperInput.parse(input);
        const body: NotifyShopperRequest = {
          amount: toAmount(parsed.amount),
          merchantAccount: parsed.merchantAccount,
          reference: parsed.reference,
          shopperReference: parsed.shopperReference,
          ...(parsed.billingDate !== undefined ? { billingDate: parsed.billingDate } : {}),
          ...(parsed.billingSequenceNumber !== undefined
            ? { billingSequenceNumber: parsed.billingSequenceNumber }
            : {}),
          ...(parsed.displayedReference !== undefined ? { displayedReference: parsed.displayedReference } : {}),
          ...(parsed.recurringDetailReference !== undefined
            ? { recurringDetailReference: parsed.recurringDetailReference }
            : {}),
          ...(parsed.storedPaymentMethodId !== undefined
            ? { storedPaymentMethodId: parsed.storedPaymentMethodId }
            : {}),
        };
        return client.notifyShopper(body);
      },
    },
    {
      name: "scheduleAccountUpdater",
      description: "Schedule the Account Updater to refresh expired or updated card details for a token or card.",
      method: "POST",
      path: "/scheduleAccountUpdater",
      inputSchema: scheduleAccountUpdaterInput,
      handler: async (input: unknown): Promise<ScheduleAccountUpdaterResult> => {
        const parsed = scheduleAccountUpdaterInput.parse(input);
        const body: ScheduleAccountUpdaterRequest = {
          merchantAccount: parsed.merchantAccount,
          reference: parsed.reference,
          ...(parsed.additionalData !== undefined ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.card !== undefined ? { card: toCard(parsed.card) } : {}),
          ...(parsed.selectedRecurringDetailReference !== undefined
            ? { selectedRecurringDetailReference: parsed.selectedRecurringDetailReference }
            : {}),
          ...(parsed.shopperReference !== undefined ? { shopperReference: parsed.shopperReference } : {}),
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
