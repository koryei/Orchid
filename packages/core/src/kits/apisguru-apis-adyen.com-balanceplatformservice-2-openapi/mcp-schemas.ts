/** Reusable Zod fragments for the Balance Platform MCP tool schemas. */
import { z } from "zod";

/** Amount with a three-letter currency code and a minor-unit value. */
export const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

/** Lifecycle status shared by account holders, balance accounts and instruments. */
export const statusSchema = z.enum(["active", "closed", "inactive", "suspended"]);

/** Offset/limit pagination shape. */
export const paginationShape = {
  offset: z.number().int().min(0).optional().describe("Number of items to skip."),
  limit: z.number().int().min(1).max(100).optional().describe("Maximum items per page (100 max)."),
};

/** Free-form JSON object. */
export const jsonObjectSchema = z.record(z.unknown());

/** Body of a create-account-holder call. */
export const accountHolderInfoSchema = z.object({
  legalEntityId: z.string().min(1).describe("Unique identifier of the legal entity."),
  balancePlatform: z.string().optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
  metadata: z.record(z.string()).optional(),
  capabilities: z.record(jsonObjectSchema).optional(),
});

/** Body of an update-account-holder call. */
export const accountHolderUpdateSchema = accountHolderInfoSchema.partial().extend({
  status: statusSchema.optional(),
  primaryBalanceAccount: z.string().optional(),
});

/** Body of a create-balance-account call. */
export const balanceAccountInfoSchema = z.object({
  accountHolderId: z.string().min(1).describe("Unique identifier of the account holder."),
  defaultCurrencyCode: z.string().length(3).optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

/** Body of an update-balance-account call. */
export const balanceAccountUpdateSchema = balanceAccountInfoSchema.partial().extend({
  status: statusSchema.optional(),
});

/** Fields shared by the create and update sweep bodies. */
export const sweepBaseSchema = z.object({
  schedule: z.object({
    type: z.enum(["daily", "weekly", "monthly", "balance", "cron"]),
    cronExpression: z.string().optional(),
  }),
  currency: z.string().length(3),
  counterparty: z.object({
    balanceAccountId: z.string().optional(),
    transferInstrumentId: z.string().optional(),
    merchantAccount: z.string().optional(),
  }),
  category: z.enum(["bank", "internal", "platformPayment"]).optional(),
  description: z.string().max(140).optional(),
  priorities: z
    .array(z.enum(["crossBorder", "fast", "instant", "internal", "regular", "wire"]))
    .optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sweepAmount: amountSchema.optional(),
  targetAmount: amountSchema.optional(),
  triggerAmount: amountSchema.optional(),
  type: z.enum(["pull", "push"]).optional(),
});

/** Body of a create-payment-instrument-group call. */
export const paymentInstrumentGroupSchema = z.object({
  balancePlatform: z.string().min(1),
  txVariant: z.string().min(1),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  properties: z.record(z.string()).optional(),
});

/** Body of a create-payment-instrument call. */
export const paymentInstrumentBaseSchema = z.object({
  balanceAccountId: z.string().min(1),
  issuingCountryCode: z.string().length(2),
  type: z.enum(["bankAccount", "card"]),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  status: statusSchema.optional(),
  statusReason: z.string().optional(),
  paymentInstrumentGroupId: z.string().optional(),
  card: jsonObjectSchema.optional(),
  bankAccount: jsonObjectSchema.optional(),
});

/** Body of an update-payment-instrument call. */
export const paymentInstrumentUpdateSchema = z.object({
  balanceAccountId: z.string().optional(),
  status: statusSchema.optional(),
  statusComment: z.string().optional(),
  statusReason: z.string().optional(),
  card: jsonObjectSchema.optional(),
});

/** Body of a reveal-data call. */
export const paymentInstrumentRevealSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
});

/** Body of an update-network-token call. */
export const networkTokenUpdateSchema = z.object({
  status: z.enum(["active", "inactive", "suspended", "closed"]).optional(),
});

/** Fields shared by the create and update transaction-rule bodies. */
export const transactionRuleBaseSchema = z.object({
  type: z.enum(["allowList", "blockList", "maxUsage", "velocity"]),
  description: z.string().max(300),
  reference: z.string().max(150),
  status: z.enum(["active", "inactive"]).optional(),
  outcomeType: z.enum(["enforceSCA", "hardBlock", "scoreBased"]).optional(),
  aggregationLevel: z.string().optional(),
  score: z.number().int().min(-100).max(100).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  interval: z
    .object({
      type: z.string().optional(),
      timeZone: z.string().optional(),
      timeOfDay: z.string().optional(),
      duration: z
        .object({
          unit: z.enum(["days", "hours", "minutes", "months", "weeks"]).optional(),
          value: z.number().int().optional(),
        })
        .optional(),
    })
    .optional(),
  entityKey: z
    .object({
      entityReference: z.string().optional(),
      entityType: z.string().optional(),
    })
    .optional(),
  ruleRestrictions: jsonObjectSchema.optional(),
  requestType: z
    .enum(["authentication", "authorization", "bankTransfer", "tokenization"])
    .optional(),
});

/** Body of a change-PIN call. */
export const pinChangeSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
  token: z.string().min(1),
  encryptedPinBlock: z.string().min(1),
});

/** Body of a reveal-PIN call. */
export const revealPinSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
});

/** Body of a calculate-transfer-routes call. */
export const transferRouteRequestSchema = z.object({
  balancePlatform: z.string().optional(),
  category: z.string().optional(),
  country: z.string().optional(),
  currency: z.string().length(3),
  counterparty: jsonObjectSchema.optional(),
  priorities: z.array(z.string()).optional(),
});

/** Body of a validate-bank-account-identification call. */
export const bankAccountValidationSchema = z.object({
  accountIdentification: jsonObjectSchema.describe("Bank account identification details."),
});

/** Query filters of the card order list. */
export const cardOrderFiltersSchema = z.object({
  id: z.string().optional(),
  cardManufacturingProfileId: z.string().optional(),
  status: z.string().optional(),
  txVariantCode: z.string().optional(),
  createdSince: z.string().optional(),
  createdUntil: z.string().optional(),
  lockedSince: z.string().optional(),
  lockedUntil: z.string().optional(),
  serviceCenter: z.string().optional(),
  ...paginationShape,
});
