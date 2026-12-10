/**
 * Semantic MCP server for the Adyen Payout API (v52).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PayoutClient,
  type ModifyRequest,
  type ModifyResponse,
  type PayoutRequest,
  type PayoutResponse,
  type SDKConfig,
  type StoreDetailAndSubmitRequest,
  type StoreDetailAndSubmitResponse,
  type StoreDetailRequest,
  type StoreDetailResponse,
  type SubmitRequest,
  type SubmitResponse,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).optional().describe("Three-character ISO currency code."),
    value: z.number().int().optional().describe("Amount in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().max(3000).optional(),
    country: z.string().optional().describe("Two-character ISO-3166-1 alpha-2 country code."),
    houseNumberOrName: z.string().max(3000).optional(),
    postalCode: z.string().optional(),
    stateOrProvince: z.string().optional(),
    street: z.string().max(3000).optional(),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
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

const recurringSchema = z
  .object({
    contract: z.enum(["ONECLICK", "RECURRING", "PAYOUT"]).optional(),
    recurringDetailName: z.string().optional(),
    recurringExpiry: z.string().optional(),
    recurringFrequency: z.string().optional(),
    tokenService: z.enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"]).optional(),
  })
  .strict();

const fundSourceSchema = z
  .object({
    additionalData: z.record(z.string()).optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    shopperEmail: z.string().optional(),
    shopperName: nameSchema.optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

const shopperInteractionSchema = z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]);

const entityTypeSchema = z.enum(["NaturalPerson", "Company"]);

export const confirmThirdPartyInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    originalReference: z.string().min(1).describe("The PSP reference from the /submitThirdParty response."),
  })
  .strict();

export const declineThirdPartyInput = confirmThirdPartyInput;

export const payoutInput = z
  .object({
    amount: amountSchema.describe("The amount information for the transaction."),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    fraudOffset: z.number().int().optional(),
    fundSource: fundSourceSchema.optional(),
    merchantAccount: z.string().min(1),
    recurring: recurringSchema.optional(),
    reference: z.string().max(80).min(1),
    selectedRecurringDetailReference: z.string().optional(),
    shopperEmail: z.string().optional(),
    shopperInteraction: shopperInteractionSchema.optional(),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().min(3).optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

export const storeDetailInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    bank: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    dateOfBirth: z.string().optional(),
    entityType: entityTypeSchema.optional(),
    fraudOffset: z.number().int().optional(),
    merchantAccount: z.string().min(1),
    nationality: z.string().length(2).optional(),
    recurring: recurringSchema.optional(),
    selectedBrand: z.string().optional(),
    shopperEmail: z.string().min(1),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().min(1),
    socialSecurityNumber: z.string().optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

export const storeDetailAndSubmitInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    amount: amountSchema,
    bank: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    dateOfBirth: z.string().min(1),
    entityType: entityTypeSchema,
    fraudOffset: z.number().int().optional(),
    merchantAccount: z.string().min(1),
    nationality: z.string().length(2),
    recurring: recurringSchema,
    reference: z.string().min(1),
    selectedBrand: z.string().optional(),
    shopperEmail: z.string().min(1),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().min(1),
    shopperStatement: z.string().optional(),
    socialSecurityNumber: z.string().optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

export const submitThirdPartyInput = z
  .object({
    additionalData: z.record(z.string()).optional(),
    amount: amountSchema,
    dateOfBirth: z.string().optional(),
    entityType: entityTypeSchema.optional(),
    fraudOffset: z.number().int().optional(),
    merchantAccount: z.string().min(1),
    nationality: z.string().optional(),
    recurring: recurringSchema,
    reference: z.string().min(1),
    selectedRecurringDetailReference: z.string().min(1),
    shopperEmail: z.string().min(1),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().min(1),
    shopperStatement: z.string().optional(),
    socialSecurityNumber: z.string().optional(),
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
  const client = new PayoutClient(config);
  return [
    {
      name: "confirmThirdParty",
      description: "Confirm a previously submitted payout so that it is paid out.",
      method: "POST",
      path: "/confirmThirdParty",
      inputSchema: confirmThirdPartyInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = confirmThirdPartyInput.parse(input);
        const body: ModifyRequest = {
          merchantAccount: parsed.merchantAccount,
          originalReference: parsed.originalReference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
        };
        return client.confirmThirdParty(body);
      },
    },
    {
      name: "declineThirdParty",
      description: "Cancel a previously submitted payout so that it is not paid out.",
      method: "POST",
      path: "/declineThirdParty",
      inputSchema: declineThirdPartyInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = declineThirdPartyInput.parse(input);
        const body: ModifyRequest = {
          merchantAccount: parsed.merchantAccount,
          originalReference: parsed.originalReference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
        };
        return client.declineThirdParty(body);
      },
    },
    {
      name: "payout",
      description: "Make an instant card payout to a shopper's card or bank account.",
      method: "POST",
      path: "/payout",
      inputSchema: payoutInput,
      handler: async (input: unknown): Promise<PayoutResponse> => {
        const parsed = payoutInput.parse(input);
        const body: PayoutRequest = {
          amount: parsed.amount,
          merchantAccount: parsed.merchantAccount,
          reference: parsed.reference,
          ...(parsed.billingAddress ? { billingAddress: parsed.billingAddress } : {}),
          ...(parsed.card ? { card: parsed.card } : {}),
          ...(parsed.fraudOffset !== undefined ? { fraudOffset: parsed.fraudOffset } : {}),
          ...(parsed.fundSource ? { fundSource: parsed.fundSource } : {}),
          ...(parsed.recurring ? { recurring: parsed.recurring } : {}),
          ...(parsed.selectedRecurringDetailReference
            ? { selectedRecurringDetailReference: parsed.selectedRecurringDetailReference }
            : {}),
          ...(parsed.shopperEmail ? { shopperEmail: parsed.shopperEmail } : {}),
          ...(parsed.shopperInteraction ? { shopperInteraction: parsed.shopperInteraction } : {}),
          ...(parsed.shopperName ? { shopperName: parsed.shopperName } : {}),
          ...(parsed.shopperReference ? { shopperReference: parsed.shopperReference } : {}),
          ...(parsed.telephoneNumber ? { telephoneNumber: parsed.telephoneNumber } : {}),
        };
        return client.payout(body);
      },
    },
    {
      name: "storeDetail",
      description: "Store payout details under the PAYOUT recurring contract for later payouts.",
      method: "POST",
      path: "/storeDetail",
      inputSchema: storeDetailInput,
      handler: async (input: unknown): Promise<StoreDetailResponse> => {
        const parsed = storeDetailInput.parse(input);
        const body: StoreDetailRequest = {
          merchantAccount: parsed.merchantAccount,
          shopperEmail: parsed.shopperEmail,
          shopperReference: parsed.shopperReference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.bank ? { bank: parsed.bank } : {}),
          ...(parsed.billingAddress ? { billingAddress: parsed.billingAddress } : {}),
          ...(parsed.card ? { card: parsed.card } : {}),
          ...(parsed.dateOfBirth ? { dateOfBirth: parsed.dateOfBirth } : {}),
          ...(parsed.entityType ? { entityType: parsed.entityType } : {}),
          ...(parsed.fraudOffset !== undefined ? { fraudOffset: parsed.fraudOffset } : {}),
          ...(parsed.nationality ? { nationality: parsed.nationality } : {}),
          ...(parsed.recurring ? { recurring: parsed.recurring } : {}),
          ...(parsed.selectedBrand ? { selectedBrand: parsed.selectedBrand } : {}),
          ...(parsed.shopperName ? { shopperName: parsed.shopperName } : {}),
          ...(parsed.socialSecurityNumber ? { socialSecurityNumber: parsed.socialSecurityNumber } : {}),
          ...(parsed.telephoneNumber ? { telephoneNumber: parsed.telephoneNumber } : {}),
        };
        return client.storeDetail(body);
      },
    },
    {
      name: "storeDetailAndSubmitThirdParty",
      description: "Store payout details and submit a payout for review in a single call.",
      method: "POST",
      path: "/storeDetailAndSubmitThirdParty",
      inputSchema: storeDetailAndSubmitInput,
      handler: async (input: unknown): Promise<StoreDetailAndSubmitResponse> => {
        const parsed = storeDetailAndSubmitInput.parse(input);
        const body: StoreDetailAndSubmitRequest = {
          amount: parsed.amount,
          dateOfBirth: parsed.dateOfBirth,
          entityType: parsed.entityType,
          merchantAccount: parsed.merchantAccount,
          nationality: parsed.nationality,
          recurring: parsed.recurring,
          reference: parsed.reference,
          shopperEmail: parsed.shopperEmail,
          shopperReference: parsed.shopperReference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.bank ? { bank: parsed.bank } : {}),
          ...(parsed.billingAddress ? { billingAddress: parsed.billingAddress } : {}),
          ...(parsed.card ? { card: parsed.card } : {}),
          ...(parsed.fraudOffset !== undefined ? { fraudOffset: parsed.fraudOffset } : {}),
          ...(parsed.selectedBrand ? { selectedBrand: parsed.selectedBrand } : {}),
          ...(parsed.shopperName ? { shopperName: parsed.shopperName } : {}),
          ...(parsed.shopperStatement ? { shopperStatement: parsed.shopperStatement } : {}),
          ...(parsed.socialSecurityNumber ? { socialSecurityNumber: parsed.socialSecurityNumber } : {}),
          ...(parsed.telephoneNumber ? { telephoneNumber: parsed.telephoneNumber } : {}),
        };
        return client.storeDetailAndSubmitThirdParty(body);
      },
    },
    {
      name: "submitThirdParty",
      description: "Submit a payout using payment details previously stored with /storeDetail.",
      method: "POST",
      path: "/submitThirdParty",
      inputSchema: submitThirdPartyInput,
      handler: async (input: unknown): Promise<SubmitResponse> => {
        const parsed = submitThirdPartyInput.parse(input);
        const body: SubmitRequest = {
          amount: parsed.amount,
          merchantAccount: parsed.merchantAccount,
          recurring: parsed.recurring,
          reference: parsed.reference,
          selectedRecurringDetailReference: parsed.selectedRecurringDetailReference,
          shopperEmail: parsed.shopperEmail,
          shopperReference: parsed.shopperReference,
          ...(parsed.additionalData ? { additionalData: parsed.additionalData } : {}),
          ...(parsed.dateOfBirth ? { dateOfBirth: parsed.dateOfBirth } : {}),
          ...(parsed.entityType ? { entityType: parsed.entityType } : {}),
          ...(parsed.fraudOffset !== undefined ? { fraudOffset: parsed.fraudOffset } : {}),
          ...(parsed.nationality ? { nationality: parsed.nationality } : {}),
          ...(parsed.shopperName ? { shopperName: parsed.shopperName } : {}),
          ...(parsed.shopperStatement ? { shopperStatement: parsed.shopperStatement } : {}),
          ...(parsed.socialSecurityNumber ? { socialSecurityNumber: parsed.socialSecurityNumber } : {}),
        };
        return client.submitThirdParty(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
