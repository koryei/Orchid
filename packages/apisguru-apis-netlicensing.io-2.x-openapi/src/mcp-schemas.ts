/**
 * Strict Zod input schemas for the NetLicensing MCP tools.
 *
 * Every free-text field is length-bounded, every identifier is bounded and
 * refuses path-traversal fragments, and every object is `.strict()` so unknown
 * keys (including `__proto__`) are refused instead of merged.
 */
import { z } from "zod";
import { MAX_PATH_VALUE_LENGTH } from "./security";

const MAX_TEXT = 1_024;

/** Bounded identifier used in a URL path segment. */
const idSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_VALUE_LENGTH)
  .refine((value) => !/(?:\.\.|%2e|\/|\\|\0)/i.test(value), "unsafe path characters");

/** Bounded free text. */
const textSchema = z.string().max(MAX_TEXT);

/** Bounded URL text (still bounded, never unbounded). */
const urlSchema = z.string().max(MAX_TEXT);

export const emptySchema = z.object({}).strict();

export const licenseNumberSchema = z.object({ licenseNumber: idSchema }).strict();
export const licenseeNumberSchema = z.object({ licenseeNumber: idSchema }).strict();
export const licenseTemplateNumberSchema = z.object({ licenseTemplateNumber: idSchema }).strict();
export const paymentMethodNumberSchema = z.object({ paymentMethodNumber: idSchema }).strict();
export const productNumberSchema = z.object({ productNumber: idSchema }).strict();
export const productModuleNumberSchema = z.object({ productModuleNumber: idSchema }).strict();
export const tokenNumberSchema = z.object({ tokenNumber: idSchema }).strict();
export const transactionNumberSchema = z.object({ transactionNumber: idSchema }).strict();

const forceCascadeSchema = z.boolean().optional();

export const licenseeCascadeSchema = licenseeNumberSchema.extend({ forceCascade: forceCascadeSchema }).strict();
export const licenseTemplateCascadeSchema = licenseTemplateNumberSchema
  .extend({ forceCascade: forceCascadeSchema })
  .strict();
export const productCascadeSchema = productNumberSchema.extend({ forceCascade: forceCascadeSchema }).strict();
export const productModuleCascadeSchema = productModuleNumberSchema
  .extend({ forceCascade: forceCascadeSchema })
  .strict();

export const licenseCreateSchema = z
  .object({
    licenseeNumber: idSchema,
    licenseTemplateNumber: idSchema,
    active: z.boolean(),
    number: textSchema.optional(),
    name: textSchema.optional(),
    parentfeature: textSchema.optional(),
    quantity: textSchema.optional(),
    usedQuantity: textSchema.optional(),
    startDate: textSchema.optional(),
    timeVolume: textSchema.optional(),
    timeVolumePeriod: textSchema.optional(),
    price: z.number().finite().optional(),
    currency: textSchema.optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

export const licenseUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    number: textSchema.optional(),
    name: textSchema.optional(),
    parentfeature: textSchema.optional(),
    quantity: textSchema.optional(),
    usedQuantity: textSchema.optional(),
    startDate: textSchema.optional(),
    timeVolume: textSchema.optional(),
    timeVolumePeriod: textSchema.optional(),
    price: z.number().finite().optional(),
    currency: textSchema.optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

export const licenseeCreateSchema = z
  .object({
    productNumber: idSchema,
    active: z.boolean(),
    number: textSchema.optional(),
    name: textSchema.optional(),
    markedForTransfer: z.boolean().optional(),
  })
  .strict();

export const licenseeUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    number: textSchema.optional(),
    name: textSchema.optional(),
    markedForTransfer: z.boolean().optional(),
  })
  .strict();

export const licenseeTransferSchema = z.object({ sourceLicenseeNumber: idSchema }).strict();

export const licenseeValidateSchema = z
  .object({
    action: z.enum(["checkOut", "checkIn"]).optional(),
    licenseeName: textSchema.optional(),
    nodeSecret: textSchema.optional(),
    productModuleNumber: idSchema.optional(),
    productNumber: idSchema.optional(),
    sessionId: textSchema.optional(),
  })
  .strict();

export const licenseTemplateCreateSchema = z
  .object({
    productModuleNumber: idSchema,
    name: textSchema.min(1),
    active: z.boolean(),
    licenseType: textSchema.min(1),
    automatic: z.boolean().optional(),
    currency: textSchema.optional(),
    hidden: z.boolean().optional(),
    hideLicenses: z.boolean().optional(),
    maxSessions: textSchema.optional(),
    number: textSchema.optional(),
    price: z.number().finite().optional(),
    quantity: textSchema.optional(),
    quota: textSchema.optional(),
    timeVolume: textSchema.optional(),
    timeVolumePeriod: textSchema.optional(),
  })
  .strict();

export const licenseTemplateUpdateSchema = z
  .object({
    name: textSchema.optional(),
    active: z.boolean().optional(),
    licenseType: textSchema.optional(),
    automatic: z.boolean().optional(),
    currency: textSchema.optional(),
    hidden: z.boolean().optional(),
    hideLicenses: z.boolean().optional(),
    maxSessions: textSchema.optional(),
    number: textSchema.optional(),
    price: z.number().finite().optional(),
    quantity: textSchema.optional(),
    quota: textSchema.optional(),
    timeVolume: textSchema.optional(),
    timeVolumePeriod: textSchema.optional(),
  })
  .strict();

export const paymentMethodUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    "paypal.subject": textSchema.optional(),
  })
  .strict();

export const productCreateSchema = z
  .object({
    active: z.boolean(),
    name: textSchema.min(1),
    version: textSchema.min(1),
    number: textSchema.optional(),
    description: textSchema.optional(),
    licenseeAutoCreate: z.boolean().optional(),
    licensingInfo: textSchema.optional(),
    vatMode: z.enum(["GROSS", "NET"]).optional(),
  })
  .strict();

export const productUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    name: textSchema.optional(),
    version: textSchema.optional(),
    number: textSchema.optional(),
    description: textSchema.optional(),
    licenseeAutoCreate: z.boolean().optional(),
    licensingInfo: textSchema.optional(),
    vatMode: z.enum(["GROSS", "NET"]).optional(),
  })
  .strict();

export const productModuleCreateSchema = z
  .object({
    productNumber: idSchema,
    active: z.boolean(),
    name: textSchema.min(1),
    licensingModel: textSchema.min(1),
    number: textSchema.optional(),
    licenseTemplate: z.array(textSchema).max(64).optional(),
    nodeSecretMode: z.array(textSchema).max(64).optional(),
    maxCheckoutValidity: z.number().int().optional(),
    redThreshold: z.number().int().optional(),
    yellowThreshold: z.number().int().optional(),
  })
  .strict();

export const productModuleUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    name: textSchema.optional(),
    licensingModel: textSchema.optional(),
    number: textSchema.optional(),
    licenseTemplate: z.array(textSchema).max(64).optional(),
    nodeSecretMode: z.array(textSchema).max(64).optional(),
    maxCheckoutValidity: z.number().int().optional(),
    redThreshold: z.number().int().optional(),
    yellowThreshold: z.number().int().optional(),
  })
  .strict();

export const tokenCreateSchema = z
  .object({
    tokenType: z.enum(["DEFAULT", "SHOP", "APIKEY"]),
    action: z.enum(["licenseeLogin"]).optional(),
    apiKeyRole: z
      .enum([
        "ROLE_APIKEY_LICENSEE",
        "ROLE_APIKEY_ANALYTICS",
        "ROLE_APIKEY_OPERATION",
        "ROLE_APIKEY_MAINTENANCE",
        "ROLE_APIKEY_ADMIN",
      ])
      .optional(),
    cancelURL: urlSchema.optional(),
    cancelURLTitle: textSchema.optional(),
    licenseTemplateNumber: idSchema.optional(),
    licenseeNumber: idSchema.optional(),
    predefinedShoppingItem: textSchema.optional(),
    privateKey: textSchema.optional(),
    productNumber: idSchema.optional(),
    successURL: urlSchema.optional(),
    successURLTitle: textSchema.optional(),
    type: z.enum(["ACTION"]).optional(),
  })
  .strict();

export const transactionCreateSchema = z
  .object({
    active: z.boolean(),
    status: z.enum(["CANCELLED", "CLOSED", "PENDING"]),
    source: z.enum(["SHOP"]),
    dateClosed: textSchema.optional(),
    dateCreated: textSchema.optional(),
    licenseeNumber: idSchema.optional(),
    number: textSchema.optional(),
    paymentMethod: idSchema.optional(),
  })
  .strict();

export const transactionUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    status: z.enum(["CANCELLED", "CLOSED", "PENDING"]).optional(),
    source: z.enum(["SHOP"]).optional(),
    dateClosed: textSchema.optional(),
    dateCreated: textSchema.optional(),
    number: textSchema.optional(),
    paymentMethod: idSchema.optional(),
  })
  .strict();
