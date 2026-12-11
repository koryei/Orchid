/**
 * Strict Zod schemas shared by the MCP tools of the Adyen Configuration API.
 *
 * Keeping them in their own module means the tool definitions in `mcp.ts` stay
 * readable and each schema can be unit tested in isolation.
 *
 * Every string field is bounded and free of control characters, every free-form
 * JSON field rejects prototype-polluting keys and deep nesting, and every list
 * has a hard length cap: the schemas are the first line of defence against
 * hostile MCP input.
 */
import { z } from "zod";
import { decodeRepeatedly } from "./transport";

/** Keys that would let an attacker reach the prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting accepted inside a free-form JSON field. */
const MAX_JSON_DEPTH = 16;

/** Maximum number of entries accepted in a free-form map field. */
const MAX_MAP_ENTRIES = 100;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function noControlChars(value: string): boolean {
  return !CONTROL_CHARS.test(value);
}

/** A bounded, control-character-free string. */
const safeString = z
  .string()
  .min(1)
  .max(256)
  .refine(noControlChars, { message: "control characters are not allowed" });

type SafeText = z.ZodType<string, z.ZodTypeDef, string>;

/** A bounded optional string used for descriptions and references. */
const safeText = (max: number): SafeText =>
  z
    .string()
    .max(max)
    .refine(noControlChars, { message: "control characters are not allowed" });

/** An identifier that cannot carry a path traversal sequence at any encoding. */
const safeId: SafeText = safeString.refine(
  (value) => {
    const decoded = decodeRepeatedly(value);
    return !decoded.includes("..") && !decoded.includes("\\") && !decoded.includes("/");
  },
  { message: "identifier must not contain path traversal sequences" }
);

/** Returns the first structural problem of a free-form JSON value, if any. */
function jsonSafetyIssue(value: unknown, depth = 0): string | null {
  if (depth > MAX_JSON_DEPTH) {
    return `payload is nested deeper than ${MAX_JSON_DEPTH} levels`;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const issue = jsonSafetyIssue(item, depth + 1);
      if (issue !== null) {
        return issue;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_MAP_ENTRIES) {
      return `payload object has more than ${MAX_MAP_ENTRIES} keys`;
    }
    for (const [key, item] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        return `key "${key}" is not allowed`;
      }
      if (key.length > 256) {
        return "payload object key is too long";
      }
      const issue = jsonSafetyIssue(item, depth + 1);
      if (issue !== null) {
        return issue;
      }
    }
  }
  return null;
}

/** A free-form JSON object that cannot smuggle prototype-polluting keys. */
const jsonObjectSchema = z.custom<Record<string, unknown>>(
  (value) =>
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    jsonSafetyIssue(value) === null,
  { message: "payload contains unsafe keys or is nested too deeply" }
);

const paginationSchema = {
  offset: z
    .number()
    .int()
    .min(0)
    .max(1_000_000)
    .optional()
    .describe("The number of items that you want to skip."),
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
  id: safeId.describe("The unique identifier of the resource."),
});

const idWithPaginationSchema = z.object({
  id: safeId.describe("The unique identifier of the resource."),
  ...paginationSchema,
});

const phoneSchema = z.object({
  number: safeString,
  type: z.enum(["Landline", "Mobile"]),
});

const addressSchema = z.object({
  country: z.string().length(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
  city: safeText(100).optional(),
  houseNumberOrName: safeText(100).optional(),
  postalCode: safeText(20).optional(),
  stateOrProvince: safeText(100).optional(),
  street: safeText(200).optional(),
  street2: safeText(200).optional(),
});

const contactDetailsSchema = z.object({
  email: safeText(320).refine((value) => value.includes("@"), {
    message: "email must contain @",
  }),
  phone: phoneSchema,
  address: addressSchema,
  webAddress: safeText(2048).optional(),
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
  legalEntityId: safeString.describe("The unique identifier of the legal entity."),
  balancePlatform: safeString.optional(),
  capabilities: z.record(capabilitySchema).optional(),
  contactDetails: contactDetailsSchema.optional(),
  description: safeText(300).optional(),
  reference: safeText(150).optional(),
  timeZone: safeText(64).optional(),
});

const accountHolderUpdateBodySchema = accountHolderInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
  primaryBalanceAccount: safeString.optional(),
});

const balanceAccountInfoSchema = z.object({
  accountHolderId: safeString.describe("The unique identifier of the account holder."),
  defaultCurrencyCode: z.string().length(3).optional(),
  description: safeText(300).optional(),
  reference: safeText(150).optional(),
  timeZone: safeText(64).optional(),
});

const balanceAccountUpdateSchema = balanceAccountInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
});

const documentSchema = z.object({
  type: safeString.describe("Type of the document, for example registrationDocument."),
  description: safeString,
  attachments: z.array(jsonObjectSchema).max(50).optional(),
  fileName: safeText(256).optional(),
  number: safeText(64).optional(),
  owner: jsonObjectSchema.optional(),
});

const legalEntityInfoSchema = z.object({
  type: z.enum(["individual", "organization"]),
  capabilities: z.record(jsonObjectSchema).optional(),
  entityAssociations: z.array(jsonObjectSchema).max(50).optional(),
  individual: jsonObjectSchema.optional(),
  organization: jsonObjectSchema.optional(),
  reference: safeText(150).optional(),
});

const legalEntityInfoRequiredTypeSchema = legalEntityInfoSchema.extend({
  type: z.enum(["individual", "organization"]),
});

const paymentInstrumentGroupSchema = z.object({
  balancePlatform: safeString,
  txVariant: safeString,
  description: safeText(300).optional(),
  properties: z.record(safeText(256)).optional(),
  reference: safeText(150).optional(),
});

const paymentInstrumentBaseSchema = z.object({
  balanceAccountId: safeString,
  issuingCountryCode: z.string().length(2),
  type: z.enum(["bankAccount", "card"]),
  card: jsonObjectSchema.optional(),
  description: safeText(300).optional(),
  paymentInstrumentGroupId: safeString.optional(),
  reference: safeText(150).optional(),
  status: safeText(64).optional(),
});

const paymentInstrumentUpdateSchema = z.object({
  balanceAccountId: safeString.optional(),
  card: jsonObjectSchema.optional(),
  status: safeText(64).optional(),
  statusComment: safeText(300).optional(),
});

const intervalSchema = z.object({
  type: z.enum(["daily", "lifetime", "monthly", "perTransaction", "weekly"]),
});

const transactionRuleBaseSchema = z.object({
  type: z.enum(["allowList", "blockList", "maxUsage", "velocity"]),
  description: safeText(300),
  reference: safeText(150),
  amount: amountSchema.optional(),
  countries: z.array(z.string().length(2)).max(250).optional(),
  interval: intervalSchema,
  status: z.enum(["active", "inactive"]).optional(),
  startDate: safeText(40).optional(),
  endDate: safeText(40).optional(),
  maxTransactions: z.number().int().min(0).optional(),
  paymentInstrumentGroupId: safeString.optional(),
  paymentInstrumentId: safeString.optional(),
});

const bankAccountInfoSchema = z.object({
  currencyCode: z.string().length(3),
  accountNumber: safeText(64).optional(),
  accountType: safeText(64).optional(),
  bankBicSwift: safeText(32).optional(),
  bankCity: safeText(100).optional(),
  bankCode: safeText(32).optional(),
  bankName: safeText(100).optional(),
  branchCode: safeText(32).optional(),
  checkCode: safeText(32).optional(),
  countryCode: z.string().length(2).optional(),
  iban: safeText(34).optional(),
});

const transferInstrumentInfoSchema = z.object({
  legalEntityId: safeString,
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
  safeId,
  safeString,
  safeText,
  transactionRuleBaseSchema,
  transferInstrumentInfoSchema,
};
