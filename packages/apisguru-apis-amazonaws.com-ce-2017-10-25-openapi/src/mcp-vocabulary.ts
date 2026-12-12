/**
 * Domain vocabulary of the AWS Cost Explorer parameters.
 *
 * Each schema describes one parameter shape of the OpenAPI document: its
 * bounds, its enum members and what it means. Object schemas are strict so an
 * unknown key is rejected instead of silently forwarded, and the filter
 * expression is depth-bounded so a hostile payload cannot force unbounded
 * recursion.
 */
import { z } from "zod";

/** Loose JSON object shape used for free-form payloads. */
type JsonObject = Record<string, unknown>;

const yearMonthDaySchema = z
  .string()
  .max(40)
  .regex(/^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}:\d{2}Z)?$/, "Expected YYYY-MM-DD or YYYY-MM-DDTHH:MM:SSZ")
  .describe("ISO-8601 date (YYYY-MM-DD) or date-time (YYYY-MM-DDTHH:MM:SSZ).");

const dateIntervalSchema = z
  .object({
    Start: yearMonthDaySchema.describe("Inclusive start of the time period."),
    End: yearMonthDaySchema.describe("Exclusive end of the time period."),
  })
  .strict()
  .describe("Time period of the request; the end date is exclusive.");

const genericStringSchema = z.string().min(0).max(1024).describe("Opaque string value.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws[-a-z0-9]*:[a-z0-9]+:[-a-z0-9]*:[0-9]{12}:[-a-zA-Z0-9/:_]+$/)
  .describe("Amazon Resource Name, e.g. arn:aws:ce::123456789012:anomalymonitor/abc123.");

const nextPageTokenSchema = z.string().min(0).max(8192).describe("Opaque pagination token.");

const pageSizeSchema = z.number().int().min(1).describe("Number of entries in a paginated response.");

const maxResultsSchema = z.number().int().min(1).describe("Maximum number of objects to return.");

const searchStringSchema = z.string().max(1024).describe("String used to search filter names or values.");

const matchOptionSchema = z
  .enum([
    "EQUALS",
    "ABSENT",
    "STARTS_WITH",
    "ENDS_WITH",
    "CONTAINS",
    "CASE_SENSITIVE",
    "CASE_INSENSITIVE",
    "GREATER_THAN_OR_EQUAL",
  ])
  .describe("How a filter value is matched.");

const dimensionSchema = z
  .enum([
    "AZ",
    "INSTANCE_TYPE",
    "LINKED_ACCOUNT",
    "LINKED_ACCOUNT_NAME",
    "OPERATION",
    "PURCHASE_TYPE",
    "REGION",
    "SERVICE",
    "SERVICE_CODE",
    "USAGE_TYPE",
    "USAGE_TYPE_GROUP",
    "RECORD_TYPE",
    "OPERATING_SYSTEM",
    "TENANCY",
    "SCOPE",
    "PLATFORM",
    "SUBSCRIPTION_ID",
    "LEGAL_ENTITY_NAME",
    "DEPLOYMENT_OPTION",
    "DATABASE_ENGINE",
    "CACHE_ENGINE",
    "INSTANCE_TYPE_FAMILY",
    "BILLING_ENTITY",
    "RESERVATION_ID",
    "RESOURCE_ID",
    "RIGHTSIZING_TYPE",
    "SAVINGS_PLANS_TYPE",
    "SAVINGS_PLAN_ARN",
    "PAYMENT_OPTION",
    "AGREEMENT_END_DATE_TIME_AFTER",
    "AGREEMENT_END_DATE_TIME_BEFORE",
    "INVOICING_ENTITY",
    "ANOMALY_TOTAL_IMPACT_ABSOLUTE",
    "ANOMALY_TOTAL_IMPACT_PERCENTAGE",
  ])
  .describe("Dimension name used for filtering and grouping.");

const granularitySchema = z
  .enum(["DAILY", "MONTHLY", "HOURLY"])
  .describe("Granularity of the cost data: DAILY, MONTHLY or HOURLY.");

const metricSchema = z
  .enum([
    "BLENDED_COST",
    "UNBLENDED_COST",
    "AMORTIZED_COST",
    "NET_UNBLENDED_COST",
    "NET_AMORTIZED_COST",
    "USAGE_QUANTITY",
    "NORMALIZED_USAGE_AMOUNT",
  ])
  .describe("Cost metric used by a forecast call.");

const metricNamesSchema = z
  .array(z.string().max(1024))
  .max(100)
  .describe("Metrics returned in the query, e.g. BlendedCost or UsageQuantity.");

const sortOrderSchema = z.enum(["ASCENDING", "DESCENDING"]).describe("Order used to sort the data.");

const sortDefinitionSchema = z
  .object({
    Key: z.string().max(1024).describe("Key that is used to sort the data."),
    SortOrder: sortOrderSchema.optional(),
  })
  .strict()
  .describe("How to sort the data.");

const sortDefinitionsSchema = z
  .array(sortDefinitionSchema)
  .max(10)
  .describe("One or more sort definitions.");

const groupDefinitionSchema = z
  .object({
    Type: z.enum(["DIMENSION", "TAG", "COST_CATEGORY"]).optional().describe("Type of group."),
    Key: z.string().max(1024).optional().describe("Key for the group."),
  })
  .strict()
  .describe("Grouping criterion applied to the query.");

const groupDefinitionsSchema = z
  .array(groupDefinitionSchema)
  .max(2)
  .describe("Up to two grouping criteria.");

const filterValuesSchema = z
  .array(z.string().max(1024))
  .max(100)
  .describe("Filter values to match.");

const matchOptionsListSchema = z.array(matchOptionSchema).max(10);

const dimensionsFilterSchema = z
  .object({
    Key: dimensionSchema.optional(),
    Values: filterValuesSchema.optional(),
    MatchOptions: matchOptionsListSchema.optional(),
  })
  .strict()
  .describe("Filter on a dimension.");

const tagsFilterSchema = z
  .object({
    Key: z.string().max(1024).optional().describe("Tag key."),
    Values: filterValuesSchema.optional().describe("Tag values to match."),
    MatchOptions: matchOptionsListSchema.optional(),
  })
  .strict()
  .describe("Filter on a cost allocation tag.");

const costCategoriesFilterSchema = z
  .object({
    Key: z.string().min(1).max(50).optional().describe("Cost category name."),
    Values: z.array(z.string().min(1).max(50)).max(100).optional().describe("Cost category values."),
    MatchOptions: matchOptionsListSchema.optional(),
  })
  .strict()
  .describe("Filter on cost category values.");

/**
 * Cost filter expression. Nesting is bounded to {@link MAX_EXPRESSION_DEPTH}
 * levels so a hostile payload cannot force unbounded recursion, and every
 * level rejects unknown keys so a deeper payload fails fast at the leaf.
 */
const MAX_EXPRESSION_DEPTH = 6;

const expressionLeavesShape = {
  Dimensions: dimensionsFilterSchema.optional(),
  Tags: tagsFilterSchema.optional(),
  CostCategories: costCategoriesFilterSchema.optional(),
};

function expressionAtDepth(depth: number): z.ZodType<JsonObject> {
  if (depth >= MAX_EXPRESSION_DEPTH) {
    return z
      .object(expressionLeavesShape)
      .strict()
      .describe("Cost filter expression leaf; no further nesting is allowed.");
  }
  const nested = expressionAtDepth(depth + 1);
  return z
    .object({
      Or: z.array(nested).max(20).optional().describe("Match either expression."),
      And: z.array(nested).max(20).optional().describe("Match both expressions."),
      Not: nested.optional().describe("Negate an expression."),
      ...expressionLeavesShape,
    })
    .strict()
    .describe("Cost filter expression.");
}

const expressionSchema: z.ZodType<JsonObject> = expressionAtDepth(0);

const resourceTagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .strict()
  .describe("A key-value tag applied to a resource.");

const resourceTagListSchema = z.array(resourceTagSchema).max(200).describe("Resource tags.");

const anomalyMonitorSchema = z
  .object({
    MonitorName: genericStringSchema.describe("Name of the monitor."),
    MonitorType: z.enum(["DIMENSIONAL", "CUSTOM"]).describe("Type of the monitor."),
    MonitorArn: genericStringSchema.optional(),
    MonitorDimension: z.enum(["SERVICE"]).optional().describe("Dimension to evaluate."),
    MonitorSpecification: expressionSchema.optional(),
    DimensionalValueCount: z.number().int().min(0).optional(),
  })
  .strict()
  .describe("Cost anomaly detection monitor to create.");

const subscriberSchema = z
  .object({
    Address: genericStringSchema.optional().describe("Email address or SNS topic ARN."),
    Type: z.enum(["EMAIL", "SNS"]).optional().describe("Notification channel type."),
    Status: z.enum(["CONFIRMED", "DECLINED"]).optional().describe("Confirmation status."),
  })
  .strict()
  .describe("A subscriber notified about anomalies.");

const anomalySubscriptionSchema = z
  .object({
    MonitorArnList: z.array(arnSchema).max(100).describe("Monitors whose anomalies trigger notifications."),
    Subscribers: z.array(subscriberSchema).max(100).describe("Who is notified."),
    Frequency: z.enum(["DAILY", "IMMEDIATE", "WEEKLY"]).describe("Notification frequency."),
    SubscriptionName: genericStringSchema.describe("Name of the subscription."),
    SubscriptionArn: genericStringSchema.optional(),
    Threshold: z.number().min(0).optional().describe("Absolute impact threshold in dollars."),
    ThresholdExpression: expressionSchema.optional(),
  })
  .strict()
  .describe("Cost anomaly subscription to create.");

const costCategoryRuleSchema = z
  .object({
    Value: z.string().min(1).max(50).optional().describe("Cost category value assigned by the rule."),
    Rule: expressionSchema.optional().describe("Expression that selects line items."),
    InheritedValue: z
      .object({
        DimensionName: z.enum(["LINKED_ACCOUNT_NAME", "TAG"]).optional(),
        DimensionKey: genericStringSchema.optional(),
      })
      .strict()
      .optional()
      .describe("Dimension whose value is inherited."),
    Type: z.enum(["REGULAR", "INHERITED_VALUE"]).optional().describe("Rule type."),
  })
  .strict()
  .describe("A cost category rule.");

const costCategoryRulesSchema = z
  .array(costCategoryRuleSchema)
  .min(1)
  .max(500)
  .describe("Ordered cost category rules.");

const costCategorySplitChargeRuleSchema = z
  .object({
    Source: genericStringSchema.describe("Cost category value to split."),
    Targets: z.array(genericStringSchema).min(1).max(500).describe("Values to split across."),
    Method: z.enum(["FIXED", "PROPORTIONAL", "EVEN"]).describe("Split method."),
    Parameters: z
      .array(
        z
          .object({
            Type: z.enum(["ALLOCATION_PERCENTAGES"]).describe("Parameter type."),
            Values: z.array(genericStringSchema).min(1).max(500).describe("Parameter values."),
          })
          .strict()
          .describe("Parameter of a split charge rule.")
      )
      .min(1)
      .max(10)
      .optional(),
  })
  .strict()
  .describe("Rule that splits one cost category value across targets.");

const costCategoryRuleVersionSchema = z
  .enum(["CostCategoryExpression.v1"])
  .describe("Rule schema version in this Cost Category.");

const monitorArnListSchema = z.array(arnSchema).max(100).describe("Cost anomaly monitor ARNs");

const emptyInputSchema = z.object({}).strict().describe("This operation takes no input parameters.");

const costAllocationTagStatusEntrySchema = z
  .object({
    TagKey: z.string().max(1024).describe("Tag key."),
    Status: z.enum(["Active", "Inactive"]).describe("Desired status of the tag."),
  })
  .strict()
  .describe("Status update for one cost allocation tag.");

const zonedDateTimeSchema = z
  .string()
  .max(25)
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(([+-]\d{2}:\d{2})|Z)$/)
  .describe("Zoned ISO-8601 date-time, e.g. 2024-01-31T00:00:00Z.");

const costCategoryArnSchema = arnSchema.describe("ARN of the Cost Category.");

export {
  anomalyMonitorSchema,
  anomalySubscriptionSchema,
  arnSchema,
  costAllocationTagStatusEntrySchema,
  costCategoryArnSchema,
  costCategoryRuleVersionSchema,
  costCategoryRulesSchema,
  costCategorySplitChargeRuleSchema,
  dateIntervalSchema,
  dimensionSchema,
  emptyInputSchema,
  expressionSchema,
  genericStringSchema,
  granularitySchema,
  groupDefinitionsSchema,
  maxResultsSchema,
  metricNamesSchema,
  metricSchema,
  monitorArnListSchema,
  nextPageTokenSchema,
  pageSizeSchema,
  resourceTagListSchema,
  searchStringSchema,
  sortDefinitionSchema,
  sortDefinitionsSchema,
  subscriberSchema,
  yearMonthDaySchema,
  zonedDateTimeSchema,
};
