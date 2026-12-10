/**
 * Semantic MCP server for the Adyen Payout API (Payout v51).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PayoutServiceClient,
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

const additionalDataSchema = z.record(z.string(), z.string());

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("The three-character ISO currency code."),
    value: z.number().int().describe("The amount of the transaction, in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().max(3000).optional().describe("The name of the city."),
    country: z.string().optional().describe("The two-character ISO-3166-1 alpha-2 country code."),
    houseNumberOrName: z.string().max(3000).optional().describe("The number or name of the house."),
    postalCode: z.string().optional().describe("The postal code of the address."),
    stateOrProvince: z.string().optional().describe("The two-character ISO 3166-2 state or province code."),
    street: z.string().max(3000).optional().describe("The name of the street, without the house number."),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().optional().describe("The first name."),
    lastName: z.string().optional().describe("The last name."),
  })
  .strict();

const cardSchema = z
  .object({
    cvc: z.string().min(1).max(20).optional().describe("The card verification code."),
    expiryMonth: z.string().min(1).max(2).optional().describe("The card expiry month, zero-padded."),
    expiryYear: z.string().length(4).optional().describe("The card expiry year, four digits."),
    holderName: z.string().min(1).max(50).optional().describe("The name of the cardholder."),
    issueNumber: z.string().min(1).max(2).optional().describe("The issue number of the card."),
    number: z.string().min(4).max(19).optional().describe("The card number without separators."),
    startMonth: z.string().min(1).max(2).optional().describe("The month component of the start date."),
    startYear: z.string().length(4).optional().describe("The year component of the start date."),
  })
  .strict();

const bankAccountSchema = z
  .object({
    bankAccountNumber: z.string().optional().describe("The bank account number, without separators."),
    bankCity: z.string().optional().describe("The bank city."),
    bankLocationId: z.string().optional().describe("The location id of the bank."),
    bankName: z.string().optional().describe("The name of the bank."),
    bic: z.string().optional().describe("The Business Identifier Code (BIC) of the bank."),
    countryCode: z.string().optional().describe("The ISO two-character country code of the bank."),
    iban: z.string().optional().describe("The International Bank Account Number (IBAN)."),
    ownerName: z.string().optional().describe("The name of the bank account holder."),
    taxId: z.string().optional().describe("The bank account holder's tax ID."),
  })
  .strict();

const recurringSchema = z
  .object({
    contract: z
      .enum(["ONECLICK", "RECURRING", "PAYOUT"])
      .optional()
      .describe("The type of recurring contract to be used."),
    recurringDetailName: z.string().optional().describe("A descriptive name for this detail."),
    recurringExpiry: z.string().optional().describe("Date after which no further authorisations shall be performed."),
    recurringFrequency: z.string().optional().describe("Minimum number of days between authorisations."),
    tokenService: z
      .enum(["VISATOKENSERVICE", "MCTOKENSERVICE", "AMEXTOKENSERVICE", "TOKEN_SHARING"])
      .optional()
      .describe("The name of the token service."),
  })
  .strict();

const fundSourceSchema = z
  .object({
    additionalData: additionalDataSchema.optional().describe("A map of name-value pairs for additional data."),
    billingAddress: addressSchema.optional().describe("The address where to send the invoice."),
    card: cardSchema.optional().describe("Credit card data of the person funding the payout."),
    shopperEmail: z.string().optional().describe("Email address of the person."),
    shopperName: nameSchema.optional().describe("Name of the person."),
    telephoneNumber: z.string().optional().describe("Phone number of the person."),
  })
  .strict();

export const confirmThirdPartyInput = z
  .object({
    additionalData: additionalDataSchema.optional().describe("Additional data for the payout request."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier to process the transaction."),
    originalReference: z.string().min(1).describe("The PSP reference received in the submitThirdParty response."),
  })
  .strict();

export const declineThirdPartyInput = confirmThirdPartyInput;

export const payoutInput = z
  .object({
    amount: amountSchema.describe("The amount information for the transaction, in minor units."),
    billingAddress: addressSchema.optional().describe("The address where to send the invoice."),
    card: cardSchema.optional().describe("A container for card data."),
    fraudOffset: z.number().int().optional().describe("An integer value added to the normal fraud score."),
    fundSource: fundSourceSchema.optional().describe("The person or entity funding the money."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier to process the transaction."),
    recurring: recurringSchema.optional().describe("The recurring settings for the payment."),
    reference: z.string().min(1).describe("The reference that uniquely identifies the payment."),
    selectedRecurringDetailReference: z
      .string()
      .optional()
      .describe("The recurringDetailReference to use; LATEST selects the most recent one."),
    shopperEmail: z.string().optional().describe("The shopper's email address."),
    shopperInteraction: z
      .enum(["Ecommerce", "ContAuth", "Moto", "POS"])
      .optional()
      .describe("The sales channel through which the shopper gives their card details."),
    shopperName: nameSchema.optional().describe("The shopper's full name."),
    shopperReference: z.string().optional().describe("Your reference to uniquely identify this shopper."),
    telephoneNumber: z.string().optional().describe("The shopper's telephone number."),
  })
  .strict();

export const storeDetailInput = z
  .object({
    additionalData: additionalDataSchema.optional().describe("Additional data for the payout request."),
    bank: bankAccountSchema.optional().describe("A container for bank account data."),
    billingAddress: addressSchema.optional().describe("The billing address."),
    card: cardSchema.optional().describe("A container for card data."),
    dateOfBirth: z.string().optional().describe("The date of birth in ISO-8601 format (YYYY-MM-DD)."),
    entityType: z.enum(["NaturalPerson", "Company"]).optional().describe("The type of the entity the payout is for."),
    fraudOffset: z.number().int().optional().describe("An integer value added to the normal fraud score."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier to process the transaction."),
    nationality: z.string().max(2).optional().describe("The shopper's nationality as an ISO 2-character code."),
    recurring: recurringSchema.describe("A container for the recurring contract; contract must be PAYOUT."),
    selectedBrand: z.string().optional().describe("The name of the brand to make a payout to."),
    shopperEmail: z.string().email().describe("The shopper's email address."),
    shopperName: nameSchema.optional().describe("The shopper's name."),
    shopperReference: z.string().min(1).describe("The shopper's reference for the payment transaction."),
    socialSecurityNumber: z.string().optional().describe("The shopper's social security number."),
  })
  .strict();

export const storeDetailAndSubmitThirdPartyInput = z
  .object({
    additionalData: additionalDataSchema.optional().describe("Additional data for the payout request."),
    amount: amountSchema.describe("The payable amount of the transaction, in minor units."),
    bank: bankAccountSchema.optional().describe("A container for bank account data."),
    billingAddress: addressSchema.optional().describe("The billing address."),
    card: cardSchema.optional().describe("A container for card data."),
    dateOfBirth: z.string().describe("The date of birth in ISO-8601 format (YYYY-MM-DD)."),
    entityType: z.enum(["NaturalPerson", "Company"]).describe("The type of the entity the payout is for."),
    fraudOffset: z.number().int().optional().describe("An integer value added to the normal fraud score."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier to process the transaction."),
    nationality: z.string().max(2).describe("The shopper's nationality as an ISO 2-character code."),
    recurring: recurringSchema.describe("A container for the recurring contract; contract must be PAYOUT."),
    reference: z.string().min(1).describe("The merchant reference for this payment."),
    selectedBrand: z.string().optional().describe("The name of the brand to make a payout to."),
    shopperEmail: z.string().email().describe("The shopper's email address."),
    shopperName: nameSchema.optional().describe("The shopper's name."),
    shopperReference: z.string().min(1).describe("The shopper's reference for the payment transaction."),
    shopperStatement: z.string().optional().describe("The description of this payout on the bank statement."),
    socialSecurityNumber: z.string().optional().describe("The shopper's social security number."),
  })
  .strict();

export const submitThirdPartyInput = z
  .object({
    additionalData: additionalDataSchema.optional().describe("Additional data for the payout request."),
    amount: amountSchema.describe("The payable amount of the transaction, in minor units."),
    dateOfBirth: z.string().optional().describe("The date of birth in ISO-8601 format (YYYY-MM-DD)."),
    entityType: z.enum(["NaturalPerson", "Company"]).optional().describe("The type of the entity the payout is for."),
    fraudOffset: z.number().int().optional().describe("An integer value added to the normal fraud score."),
    merchantAccount: z.string().min(1).describe("The merchant account identifier to process the transaction."),
    nationality: z.string().optional().describe("The shopper's nationality as an ISO 2-character code."),
    recurring: recurringSchema.describe("A container for the recurring contract; contract must be PAYOUT."),
    reference: z.string().min(1).describe("The merchant reference for this payout."),
    selectedRecurringDetailReference: z
      .string()
      .min(1)
      .describe("The recurringDetailReference to use; LATEST selects the most recent one."),
    shopperEmail: z.string().email().describe("The shopper's email address."),
    shopperName: nameSchema.optional().describe("The shopper's name."),
    shopperReference: z.string().min(1).describe("The shopper's reference for the payout transaction."),
    shopperStatement: z.string().optional().describe("The description of this payout on the bank statement."),
    socialSecurityNumber: z.string().optional().describe("The shopper's social security number."),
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

function compact<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) out[key] = entry;
  }
  return out as T;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new PayoutServiceClient(config);
  return [
    {
      name: "confirmThirdParty",
      description: "Confirms a previously submitted payout. To cancel a payout, use declineThirdParty.",
      method: "POST",
      path: "/confirmThirdParty",
      inputSchema: confirmThirdPartyInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = confirmThirdPartyInput.parse(input);
        const body: ModifyRequest = compact({
          additionalData: parsed.additionalData,
          merchantAccount: parsed.merchantAccount,
          originalReference: parsed.originalReference,
        });
        return client.confirmThirdParty(body);
      },
    },
    {
      name: "declineThirdParty",
      description: "Cancels a previously submitted payout. To confirm and send a payout, use confirmThirdParty.",
      method: "POST",
      path: "/declineThirdParty",
      inputSchema: declineThirdPartyInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = declineThirdPartyInput.parse(input);
        const body: ModifyRequest = compact({
          additionalData: parsed.additionalData,
          merchantAccount: parsed.merchantAccount,
          originalReference: parsed.originalReference,
        });
        return client.declineThirdParty(body);
      },
    },
    {
      name: "payout",
      description: "Makes an instant card payout to your customer, with funds available within 30 minutes.",
      method: "POST",
      path: "/payout",
      inputSchema: payoutInput,
      handler: async (input: unknown): Promise<PayoutResponse> => {
        const parsed = payoutInput.parse(input);
        const body: PayoutRequest = compact({
          amount: parsed.amount,
          billingAddress: parsed.billingAddress,
          card: parsed.card,
          fraudOffset: parsed.fraudOffset,
          fundSource: parsed.fundSource,
          merchantAccount: parsed.merchantAccount,
          recurring: parsed.recurring,
          reference: parsed.reference,
          selectedRecurringDetailReference: parsed.selectedRecurringDetailReference,
          shopperEmail: parsed.shopperEmail,
          shopperInteraction: parsed.shopperInteraction,
          shopperName: parsed.shopperName,
          shopperReference: parsed.shopperReference,
          telephoneNumber: parsed.telephoneNumber,
        });
        return client.payout(body);
      },
    },
    {
      name: "storeDetail",
      description: "Stores payment details under the PAYOUT recurring contract for later use with submitThirdParty.",
      method: "POST",
      path: "/storeDetail",
      inputSchema: storeDetailInput,
      handler: async (input: unknown): Promise<StoreDetailResponse> => {
        const parsed = storeDetailInput.parse(input);
        const body: StoreDetailRequest = compact({
          additionalData: parsed.additionalData,
          bank: parsed.bank,
          billingAddress: parsed.billingAddress,
          card: parsed.card,
          dateOfBirth: parsed.dateOfBirth,
          entityType: parsed.entityType,
          fraudOffset: parsed.fraudOffset,
          merchantAccount: parsed.merchantAccount,
          nationality: parsed.nationality,
          recurring: parsed.recurring,
          selectedBrand: parsed.selectedBrand,
          shopperEmail: parsed.shopperEmail,
          shopperName: parsed.shopperName,
          shopperReference: parsed.shopperReference,
          socialSecurityNumber: parsed.socialSecurityNumber,
        });
        return client.storeDetail(body);
      },
    },
    {
      name: "storeDetailAndSubmitThirdParty",
      description: "Submits a payout and stores its details for subsequent payouts. The payout must be confirmed or declined.",
      method: "POST",
      path: "/storeDetailAndSubmitThirdParty",
      inputSchema: storeDetailAndSubmitThirdPartyInput,
      handler: async (input: unknown): Promise<StoreDetailAndSubmitResponse> => {
        const parsed = storeDetailAndSubmitThirdPartyInput.parse(input);
        const body: StoreDetailAndSubmitRequest = compact({
          additionalData: parsed.additionalData,
          amount: parsed.amount,
          bank: parsed.bank,
          billingAddress: parsed.billingAddress,
          card: parsed.card,
          dateOfBirth: parsed.dateOfBirth,
          entityType: parsed.entityType,
          fraudOffset: parsed.fraudOffset,
          merchantAccount: parsed.merchantAccount,
          nationality: parsed.nationality,
          recurring: parsed.recurring,
          reference: parsed.reference,
          selectedBrand: parsed.selectedBrand,
          shopperEmail: parsed.shopperEmail,
          shopperName: parsed.shopperName,
          shopperReference: parsed.shopperReference,
          shopperStatement: parsed.shopperStatement,
          socialSecurityNumber: parsed.socialSecurityNumber,
        });
        return client.storeDetailAndSubmitThirdParty(body);
      },
    },
    {
      name: "submitThirdParty",
      description: "Submits a payout using previously stored payment details. The payout must be confirmed or declined.",
      method: "POST",
      path: "/submitThirdParty",
      inputSchema: submitThirdPartyInput,
      handler: async (input: unknown): Promise<SubmitResponse> => {
        const parsed = submitThirdPartyInput.parse(input);
        const body: SubmitRequest = compact({
          additionalData: parsed.additionalData,
          amount: parsed.amount,
          dateOfBirth: parsed.dateOfBirth,
          entityType: parsed.entityType,
          fraudOffset: parsed.fraudOffset,
          merchantAccount: parsed.merchantAccount,
          nationality: parsed.nationality,
          recurring: parsed.recurring,
          reference: parsed.reference,
          selectedRecurringDetailReference: parsed.selectedRecurringDetailReference,
          shopperEmail: parsed.shopperEmail,
          shopperName: parsed.shopperName,
          shopperReference: parsed.shopperReference,
          shopperStatement: parsed.shopperStatement,
          socialSecurityNumber: parsed.socialSecurityNumber,
        });
        return client.submitThirdParty(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
