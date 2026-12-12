/**
 * Shared Zod fragments for the MCP tool table of the Billing Conductor server.
 *
 * Keeping the reusable pieces here means a tool row only names the fields it
 * actually accepts, and every row validates ARNs, account IDs, billing periods
 * and pagination the same way.
 */
import { z } from "zod";
import { MAX_TOKEN_LENGTH } from "@factory/core/mcp-input-guard";

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const ARN = /^(arn:aws(-cn)?:billingconductor::[0-9]{12}:[a-z]+\/)?[a-zA-Z0-9-]+$/;
const ACCOUNT_ID = /^[0-9]{12}$/;
const BILLING_PERIOD = /^\d{4}-(0?[1-9]|1[012])$/;

export const arnSchema = z.string().min(1).max(100).regex(ARN, "Invalid ARN");
export const accountIdSchema = z.string().regex(ACCOUNT_ID);
export const accountIdListSchema = z.array(accountIdSchema).min(1).max(30);
export const billingPeriodSchema = z.string().regex(BILLING_PERIOD);
export const nextTokenSchema = z.string().max(MAX_TOKEN_LENGTH);
export const maxResultsSchema = z.number().int().min(1).max(100);
export const pricingRuleArnListSchema = z.array(arnSchema).min(1).max(30);
export const resourceArnListSchema = z.array(z.string().min(1).max(100)).min(1).max(30);
export const clientTokenSchema = z.string().min(1).max(64).regex(/^[a-zA-Z0-9-]+$/).optional();
export const billingGroupStatusSchema = z.enum(["ACTIVE", "PRIMARY_ACCOUNT_MISSING"]);
export const pricingRuleScopeSchema = z.enum(["GLOBAL", "SERVICE", "BILLING_ENTITY", "SKU"]);
export const pricingRuleTypeSchema = z.enum(["MARKUP", "DISCOUNT", "TIERING"]);
export const customLineItemTypeSchema = z.enum(["CREDIT", "FEE"]);
export const tieringSchema = z.object({ FreeTier: z.object({ Activated: z.boolean() }) });
export const billingPeriodRangeSchema = z.object({
  InclusiveStartBillingPeriod: billingPeriodSchema,
  ExclusiveEndBillingPeriod: billingPeriodSchema.optional(),
});
export const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !RESERVED_KEYS.has(key)), {
    message: "Reserved tag key",
  });
export const computationPreferenceSchema = z.object({ PricingPlanArn: arnSchema });
export const associationSchema = z.object({
  Association: z.string().max(100).optional(),
  AccountId: accountIdSchema.optional(),
  AccountIds: accountIdListSchema.optional(),
});
export const arnListSchema = z.array(arnSchema).min(1).max(100);
export const pagingQueryShape = {
  QueryMaxResults: z.string().max(64).optional(),
  QueryNextToken: z.string().max(MAX_TOKEN_LENGTH).optional(),
};
export const pagingBodyShape = {
  BillingPeriod: billingPeriodSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};
