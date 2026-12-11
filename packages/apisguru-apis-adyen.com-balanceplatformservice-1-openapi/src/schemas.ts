/**
 * Strict Zod schemas shared by the MCP tools of the Adyen Configuration API.
 *
 * Keeping them in their own module means the tool definitions in `mcp.ts` stay
 * readable and each schema can be unit tested in isolation.
 */
import { z } from "zod";

const jsonObjectSchema = z.record(z.unknown());

const paginationSchema = {
  offset: z.number().int().min(0).optional().describe("The number of items that you want to skip."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("The number of items returned per page, maximum 100 items."),
};

const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const idSchema = z.object({
  id: z.string().min(1).describe("The unique identifier of the resource."),
});

const idWithPaginationSchema = z.object({
  id: z.string().min(1).describe("The unique identifier of the resource."),
  ...paginationSchema,
});

const phoneSchema = z.object({
  number: z.string().min(1),
  type: z.enum(["Landline", "Mobile"]),
});

const addressSchema = z.object({
  country: z.string().min(2).max(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
  city: z.string().optional(),
  houseNumberOrName: z.string().optional(),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
  street: z.string().optional(),
  street2: z.string().optional(),
});

const contactDetailsSchema = z.object({
  email: z.string().min(3),
  phone: phoneSchema,
  address: addressSchema,
  webAddress: z.string().optional(),
});

const capabilitySchema = z.object({
  allowed: z.boolean().optional(),
  allowedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
  enabled: z.boolean().optional(),
  requested: z.boolean().optional(),
  requestedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
  verificationStatus: z.enum(["invalid", "pending", "rejected", "valid"]).optional(),
});

const accountHolderStatusSchema = z.enum(["Active", "Closed", "Inactive", "Suspended"]);

const accountHolderInfoSchema = z.object({
  legalEntityId: z.string().min(1).describe("The unique identifier of the legal entity."),
  balancePlatform: z.string().optional(),
  capabilities: z.record(capabilitySchema).optional(),
  contactDetails: contactDetailsSchema.optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
});

const accountHolderUpdateBodySchema = accountHolderInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
  primaryBalanceAccount: z.string().optional(),
});

const balanceAccountInfoSchema = z.object({
  accountHolderId: z.string().min(1).describe("The unique identifier of the account holder."),
  defaultCurrencyCode: z.string().length(3).optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
});

const balanceAccountUpdateSchema = balanceAccountInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
});

const documentSchema = z.object({
  type: z.string().min(1).describe("Type of the document, for example registrationDocument."),
  description: z.string().min(1),
  attachments: z.array(jsonObjectSchema).optional(),
  fileName: z.string().optional(),
  number: z.string().optional(),
  owner: jsonObjectSchema.optional(),
});

const legalEntityInfoSchema = z.object({
  type: z.enum(["individual", "organization"]),
  capabilities: z.record(jsonObjectSchema).optional(),
  entityAssociations: z.array(jsonObjectSchema).optional(),
  individual: jsonObjectSchema.optional(),
  organization: jsonObjectSchema.optional(),
  reference: z.string().max(150).optional(),
});

const legalEntityInfoRequiredTypeSchema = legalEntityInfoSchema.extend({
  type: z.enum(["individual", "organization"]),
});

const paymentInstrumentGroupSchema = z.object({
  balancePlatform: z.string().min(1),
  txVariant: z.string().min(1),
  description: z.string().max(300).optional(),
  properties: z.record(z.string()).optional(),
  reference: z.string().max(150).optional(),
});

const paymentInstrumentBaseSchema = z.object({
  balanceAccountId: z.string().min(1),
  issuingCountryCode: z.string().length(2),
  type: z.enum(["bankAccount", "card"]),
  card: jsonObjectSchema.optional(),
  description: z.string().max(300).optional(),
  paymentInstrumentGroupId: z.string().optional(),
  reference: z.string().max(150).optional(),
  status: z.string().optional(),
});

const paymentInstrumentUpdateSchema = z.object({
  balanceAccountId: z.string().optional(),
  card: jsonObjectSchema.optional(),
  status: z.string().optional(),
  statusComment: z.string().optional(),
});

const intervalSchema = z.object({
  type: z.enum(["daily", "lifetime", "monthly", "perTransaction", "weekly"]),
});

const transactionRuleBaseSchema = z.object({
  type: z.enum(["allowList", "blockList", "maxUsage", "velocity"]),
  description: z.string().max(300),
  reference: z.string().max(150),
  amount: amountSchema.optional(),
  countries: z.array(z.string()).optional(),
  interval: intervalSchema,
  status: z.enum(["active", "inactive"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  maxTransactions: z.number().int().min(0).optional(),
  paymentInstrumentGroupId: z.string().optional(),
  paymentInstrumentId: z.string().optional(),
});

const bankAccountInfoSchema = z.object({
  currencyCode: z.string().length(3),
  accountNumber: z.string().optional(),
  accountType: z.string().optional(),
  bankBicSwift: z.string().optional(),
  bankCity: z.string().optional(),
  bankCode: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  checkCode: z.string().optional(),
  countryCode: z.string().optional(),
  iban: z.string().optional(),
});

const transferInstrumentInfoSchema = z.object({
  legalEntityId: z.string().min(1),
  type: z.enum(["bankAccount", "recurringDetail"]),
  bankAccount: bankAccountInfoSchema,
});

const bankAccountValidationSchema = z.object({
  accountIdentification: jsonObjectSchema.describe("Bank account identification details."),
});

export {
  accountHolderInfoSchema,
  accountHolderStatusSchema,
  accountHolderUpdateBodySchema,
  addressSchema,
  amountSchema,
  balanceAccountInfoSchema,
  balanceAccountUpdateSchema,
  bankAccountInfoSchema,
  bankAccountValidationSchema,
  capabilitySchema,
  contactDetailsSchema,
  documentSchema,
  idSchema,
  idWithPaginationSchema,
  intervalSchema,
  jsonObjectSchema,
  legalEntityInfoRequiredTypeSchema,
  legalEntityInfoSchema,
  paginationSchema,
  paymentInstrumentBaseSchema,
  paymentInstrumentGroupSchema,
  paymentInstrumentUpdateSchema,
  phoneSchema,
  transactionRuleBaseSchema,
  transferInstrumentInfoSchema,
};
