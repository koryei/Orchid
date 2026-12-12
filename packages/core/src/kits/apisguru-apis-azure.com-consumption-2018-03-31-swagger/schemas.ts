/**
 * Zod input schemas for the Azure Consumption MCP tools.
 *
 * Every schema is strict: unknown keys are rejected, identifiers are bounded
 * and control characters are refused, so hostile input never reaches the SDK.
 */

import { z } from "zod";
import { isUnsafeKey } from "./security";

/** Longest accepted identifier (subscription, budget, reservation, ...). */
const ID_MAX = 256;
/** Longest accepted free-form OData expression. */
const TEXT_MAX = 2_048;

const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;

const identifierSchema = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(ID_MAX)
    .regex(NO_CONTROL, "must not contain control characters")
    .describe(label);

const mapKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(NO_CONTROL, "must not contain control characters")
  .refine((key) => !isUnsafeKey(key), "unsafe key");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/, "must be a YYYY-MM-DD API version")
  .optional()
  .describe("Version of the API to be used with the client request. The current version is 2018-03-31.");

const textSchema = (description: string, optional = true): z.ZodTypeAny => {
  const base = z.string().max(TEXT_MAX).regex(NO_CONTROL, "must not contain control characters").describe(description);
  return optional ? base.optional() : base;
};

export const filterSchema = textSchema(
  "May be used to filter results by properties such as usageEnd, usageStart, resourceGroup or instanceName. Supports 'eq', 'lt', 'gt', 'le', 'ge' and 'and'."
);
export const topSchema = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("May be used to limit the number of results to the most recent N records.");
export const skiptokenSchema = textSchema(
  "Continuation token taken from the nextLink of a previous partial result."
);
export const expandSchema = textSchema(
  "May be used to expand the properties/additionalProperties or properties/meterDetails fields."
);
export const applySchema = textSchema(
  "OData apply expression to aggregate usageDetails by tags or (tags and properties/usageStart)."
);
export const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly");
export const reservationFilterSchema = textSchema(
  "Filter reservation records by usage date range using 'ge' and 'le' on properties/usageDate.",
  false
);
export const dateFilterSchema = textSchema(
  "Required only for daily grain. Filter on properties/usageDate using 'ge' and 'le'."
);
export const recommendationsFilterSchema = textSchema(
  "May be used to filter reservationRecommendations by properties/scope and properties/lookBackPeriod."
);

export const billingAccountIdSchema = identifierSchema("BillingAccount ID");
export const billingPeriodNameSchema = identifierSchema("Billing Period Name");
export const departmentIdSchema = identifierSchema("Department ID");
export const enrollmentAccountIdSchema = identifierSchema("EnrollmentAccount ID");
export const reservationOrderIdSchema = identifierSchema("Order Id of the reservation");
export const reservationIdSchema = identifierSchema("Id of the reservation");
export const subscriptionIdSchema = identifierSchema("Azure Subscription ID");
export const resourceGroupNameSchema = identifierSchema("Azure Resource Group Name");
export const budgetNameSchema = identifierSchema("Budget Name");

/** Paging and filtering parameters shared by list operations. */
export const listShape = {
  filter: filterSchema,
  top: topSchema,
  skiptoken: skiptokenSchema,
  apiVersion: apiVersionSchema,
};

/** Usage-details paging parameters. */
export const usageShape = {
  expand: expandSchema,
  filter: filterSchema,
  apply: applySchema,
  skiptoken: skiptokenSchema,
  top: topSchema,
  apiVersion: apiVersionSchema,
};

/** Price sheet parameters. */
export const priceSheetShape = {
  expand: expandSchema,
  skiptoken: skiptokenSchema,
  top: topSchema,
  apiVersion: apiVersionSchema,
};

const costTagItemSchema = z.object({ key: z.string().max(ID_MAX).optional().describe("Cost tag key.") }).strict();

export const costTagsBodySchema = z
  .object({
    eTag: z.string().max(ID_MAX).optional(),
    id: z.string().max(TEXT_MAX).optional(),
    name: z.string().max(ID_MAX).optional(),
    type: z.string().max(ID_MAX).optional(),
    properties: z
      .object({
        costTags: z.array(costTagItemSchema).max(100).optional().describe("Cost tags."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the Create cost tags operation.");

const notificationSchema = z
  .object({
    contactEmails: z.array(z.string().max(ID_MAX)).min(1).max(50),
    contactGroups: z.array(z.string().max(TEXT_MAX)).max(50).optional(),
    contactRoles: z.array(z.string().max(ID_MAX)).max(50).optional(),
    enabled: z.boolean(),
    operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
    threshold: z.number().finite().min(0).max(1000),
  })
  .strict();

const notificationsSchema = z
  .record(mapKeySchema, notificationSchema)
  .refine((record) => Object.keys(record).length <= 50, "at most 50 notifications");

const tagFilterSchema = z
  .record(mapKeySchema, z.array(z.string().max(ID_MAX)).max(100))
  .refine((record) => Object.keys(record).length <= 20, "at most 20 tag filters");

export const budgetBodySchema = z
  .object({
    eTag: z.string().max(ID_MAX).optional(),
    id: z.string().max(TEXT_MAX).optional(),
    name: z.string().max(ID_MAX).optional(),
    type: z.string().max(ID_MAX).optional(),
    properties: z
      .object({
        amount: z.number().finite().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]),
        currentSpend: z
          .object({ amount: z.number().finite().optional(), unit: z.string().max(ID_MAX).optional() })
          .strict()
          .optional(),
        filters: z
          .object({
            meters: z.array(z.string().max(ID_MAX)).max(10).optional(),
            resourceGroups: z.array(z.string().max(ID_MAX)).max(10).optional(),
            resources: z.array(z.string().max(TEXT_MAX)).max(10).optional(),
            tags: tagFilterSchema.optional(),
          })
          .strict()
          .optional(),
        notifications: notificationsSchema.optional(),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]),
        timePeriod: z.object({ startDate: z.string().max(64), endDate: z.string().max(64).optional() }).strict(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters supplied to the Create Budget operation.");

/** Strict object schema helper shared by every tool schema. */
export function objectSchema<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> {
  return z.object(shape).strict();
}
