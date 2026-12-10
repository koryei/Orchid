/**
 * Semantic MCP server for the Adyen Payout API (v50).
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

const additionalDataSchema = z.record(z.string(), z.string());

const addressSchema = z
  .object({
    street: z.string().min(1).max(3000).describe("The name of the street."),
    houseNumberOrName: z.string().min(1).max(3000).describe("The number or name of the house."),
    city: z.string().min(1).max(3000).describe("The name of the city."),
    postalCode: z.string().min(1).describe("Postal code of the address."),
    country: z.string().min(2).max(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
    stateOrProvince: z.string().optional().describe("Two-character ISO 3166-2 state or province code."),
  })
  .strict();

const amountSchema = z
  .object({
    value: z.number().int().describe("The amount in minor units."),
    currency: z.string().length(3).describe("Three-character ISO currency code."),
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

const nameSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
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
    additionalData: additionalDataSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    shopperEmail: z.string().optional(),
    shopperName: nameSchema.optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

export const modifyRequestInput = z
  .object({
    merchantAccount: z.string().min(1).describe("The merchant account identifier."),
    originalReference: z.string().min(1).describe("The PSP reference received in the submit response."),
    additionalData: additionalDataSchema.optional(),
  })
  .strict();

export const payoutRequestInput = z
  .object({
    merchantAccount: z.string().min(1),
    reference: z.string().min(1).max(80),
    amount: amountSchema,
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    fraudOffset: z.number().int().optional(),
    fundSource: fundSourceSchema.optional(),
    recurring: recurringSchema.optional(),
    selectedRecurringDetailReference: z.string().optional(),
    shopperEmail: z.string().optional(),
    shopperInteraction: z.enum(["Ecommerce", "ContAuth", "Moto", "POS"]).optional(),
    shopperName: nameSchema.optional(),
    shopperReference: z.string().optional(),
    telephoneNumber: z.string().optional(),
  })
  .strict();

export const storeDetailRequestInput = z
  .object({
    merchantAccount: z.string().min(1),
    shopperEmail: z.string().min(1),
    shopperReference: z.string().min(1),
    recurring: recurringSchema,
    dateOfBirth: z.string().min(1),
    nationality: z.string().min(2).max(2),
    entityType: z.enum(["NaturalPerson", "Company"]),
    additionalData: additionalDataSchema.optional(),
    bank: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    fraudOffset: z.number().int().optional(),
    selectedBrand: z.string().optional(),
    shopperName: nameSchema.optional(),
    socialSecurityNumber: z.string().optional(),
  })
  .strict();

export const storeDetailAndSubmitRequestInput = z
  .object({
    merchantAccount: z.string().min(1),
    shopperEmail: z.string().min(1),
    shopperReference: z.string().min(1),
    recurring: recurringSchema,
    dateOfBirth: z.string().min(1),
    nationality: z.string().min(2).max(2),
    entityType: z.enum(["NaturalPerson", "Company"]),
    reference: z.string().min(1),
    amount: amountSchema,
    additionalData: additionalDataSchema.optional(),
    bank: bankAccountSchema.optional(),
    billingAddress: addressSchema.optional(),
    card: cardSchema.optional(),
    fraudOffset: z.number().int().optional(),
    selectedBrand: z.string().optional(),
    shopperName: nameSchema.optional(),
    shopperStatement: z.string().optional(),
    socialSecurityNumber: z.string().optional(),
  })
  .strict();

export const submitRequestInput = z
  .object({
    merchantAccount: z.string().min(1),
    reference: z.string().min(1),
    amount: amountSchema,
    shopperEmail: z.string().min(1),
    shopperReference: z.string().min(1),
    recurring: recurringSchema,
    selectedRecurringDetailReference: z.string().min(1),
    additionalData: additionalDataSchema.optional(),
    dateOfBirth: z.string().optional(),
    entityType: z.enum(["NaturalPerson", "Company"]).optional(),
    fraudOffset: z.number().int().optional(),
    nationality: z.string().optional(),
    shopperName: nameSchema.optional(),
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

/** Drops keys whose value is `undefined` so optional fields are never serialized. */
function compact<T extends object>(value: T): T {
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  return Object.fromEntries(entries) as T;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new PayoutClient(config);
  return [
    {
      name: "confirmThirdParty",
      description: "Confirms a previously submitted payout so that it is processed.",
      method: "POST",
      path: "/confirmThirdParty",
      inputSchema: modifyRequestInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = modifyRequestInput.parse(input);
        const body: ModifyRequest = compact(parsed);
        return client.confirmThirdParty(body);
      },
    },
    {
      name: "declineThirdParty",
      description: "Cancels a previously submitted payout.",
      method: "POST",
      path: "/declineThirdParty",
      inputSchema: modifyRequestInput,
      handler: async (input: unknown): Promise<ModifyResponse> => {
        const parsed = modifyRequestInput.parse(input);
        const body: ModifyRequest = compact(parsed);
        return client.declineThirdParty(body);
      },
    },
    {
      name: "payout",
      description: "Makes an instant card payout to a customer's bank account or card.",
      method: "POST",
      path: "/payout",
      inputSchema: payoutRequestInput,
      handler: async (input: unknown): Promise<PayoutResponse> => {
        const parsed = payoutRequestInput.parse(input);
        const body: PayoutRequest = compact(parsed);
        return client.payout(body);
      },
    },
    {
      name: "storeDetail",
      description: "Stores payout details under the PAYOUT recurring contract for later payouts.",
      method: "POST",
      path: "/storeDetail",
      inputSchema: storeDetailRequestInput,
      handler: async (input: unknown): Promise<StoreDetailResponse> => {
        const parsed = storeDetailRequestInput.parse(input);
        const body: StoreDetailRequest = compact(parsed);
        return client.storeDetail(body);
      },
    },
    {
      name: "storeDetailAndSubmitThirdParty",
      description: "Stores payout details and submits a payout in a single request.",
      method: "POST",
      path: "/storeDetailAndSubmitThirdParty",
      inputSchema: storeDetailAndSubmitRequestInput,
      handler: async (input: unknown): Promise<StoreDetailAndSubmitResponse> => {
        const parsed = storeDetailAndSubmitRequestInput.parse(input);
        const body: StoreDetailAndSubmitRequest = compact(parsed);
        return client.storeDetailAndSubmitThirdParty(body);
      },
    },
    {
      name: "submitThirdParty",
      description: "Submits a payout using payment details stored with storeDetail.",
      method: "POST",
      path: "/submitThirdParty",
      inputSchema: submitRequestInput,
      handler: async (input: unknown): Promise<SubmitResponse> => {
        const parsed = submitRequestInput.parse(input);
        const body: SubmitRequest = compact(parsed);
        return client.submitThirdParty(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
