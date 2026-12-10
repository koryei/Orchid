/**
 * Semantic MCP server for AWS Cost Explorer Service (2017-10-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are deliberately linear (no unbounded recursive descent on
 * attacker-controlled arrays), every object rejects unknown keys, and every
 * handler bounds the raw payload before parsing it, so hostile input cannot
 * trigger catastrophic backtracking or stack exhaustion.
 */
import { z } from "zod";
import {
  CostExplorerClient,
  SERVICE_TARGET_PREFIX,
  type CreateAnomalyMonitorRequest,
  type CreateAnomalySubscriptionRequest,
  type CreateCostCategoryDefinitionRequest,
  type DeleteAnomalyMonitorRequest,
  type DeleteAnomalySubscriptionRequest,
  type DeleteCostCategoryDefinitionRequest,
  type DescribeCostCategoryDefinitionRequest,
  type GetAnomaliesRequest,
  type GetAnomalyMonitorsRequest,
  type GetAnomalySubscriptionsRequest,
  type GetCostAndUsageRequest,
  type GetCostAndUsageWithResourcesRequest,
  type GetCostCategoriesRequest,
  type GetCostForecastRequest,
  type GetDimensionValuesRequest,
  type GetReservationCoverageRequest,
  type GetReservationPurchaseRecommendationRequest,
  type GetReservationUtilizationRequest,
  type GetRightsizingRecommendationRequest,
  type GetSavingsPlanPurchaseRecommendationDetailsRequest,
  type GetSavingsPlansCoverageRequest,
  type GetSavingsPlansPurchaseRecommendationRequest,
  type GetSavingsPlansUtilizationDetailsRequest,
  type GetSavingsPlansUtilizationRequest,
  type GetTagsRequest,
  type GetUsageForecastRequest,
  type JsonObject,
  type ListCostAllocationTagsRequest,
  type ListCostCategoryDefinitionsRequest,
  type ListSavingsPlansPurchaseRecommendationGenerationRequest,
  type ListTagsForResourceRequest,
  type OperationId,
  type ProvideAnomalyFeedbackRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateAnomalyMonitorRequest,
  type UpdateAnomalySubscriptionRequest,
  type UpdateCostAllocationTagsStatusRequest,
  type UpdateCostCategoryDefinitionRequest,
} from "./client";
import { assertBoundedPayload } from "./bounds";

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

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CostExplorerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CostExplorerClient) => Promise<unknown>;
}

type Invoker = (client: CostExplorerClient, input: JsonObject) => Promise<unknown>;

const INVOKERS: Record<OperationId, Invoker> = {
  CreateAnomalyMonitor: (c, i) => c.createAnomalyMonitor(i as CreateAnomalyMonitorRequest),
  CreateAnomalySubscription: (c, i) => c.createAnomalySubscription(i as CreateAnomalySubscriptionRequest),
  CreateCostCategoryDefinition: (c, i) =>
    c.createCostCategoryDefinition(i as CreateCostCategoryDefinitionRequest),
  DeleteAnomalyMonitor: (c, i) => c.deleteAnomalyMonitor(i as DeleteAnomalyMonitorRequest),
  DeleteAnomalySubscription: (c, i) => c.deleteAnomalySubscription(i as DeleteAnomalySubscriptionRequest),
  DeleteCostCategoryDefinition: (c, i) =>
    c.deleteCostCategoryDefinition(i as DeleteCostCategoryDefinitionRequest),
  DescribeCostCategoryDefinition: (c, i) =>
    c.describeCostCategoryDefinition(i as DescribeCostCategoryDefinitionRequest),
  GetAnomalies: (c, i) => c.getAnomalies(i as GetAnomaliesRequest),
  GetAnomalyMonitors: (c, i) => c.getAnomalyMonitors(i as GetAnomalyMonitorsRequest),
  GetAnomalySubscriptions: (c, i) => c.getAnomalySubscriptions(i as GetAnomalySubscriptionsRequest),
  GetCostAndUsage: (c, i) => c.getCostAndUsage(i as GetCostAndUsageRequest),
  GetCostAndUsageWithResources: (c, i) =>
    c.getCostAndUsageWithResources(i as GetCostAndUsageWithResourcesRequest),
  GetCostCategories: (c, i) => c.getCostCategories(i as GetCostCategoriesRequest),
  GetCostForecast: (c, i) => c.getCostForecast(i as GetCostForecastRequest),
  GetDimensionValues: (c, i) => c.getDimensionValues(i as GetDimensionValuesRequest),
  GetReservationCoverage: (c, i) => c.getReservationCoverage(i as GetReservationCoverageRequest),
  GetReservationPurchaseRecommendation: (c, i) =>
    c.getReservationPurchaseRecommendation(i as GetReservationPurchaseRecommendationRequest),
  GetReservationUtilization: (c, i) =>
    c.getReservationUtilization(i as GetReservationUtilizationRequest),
  GetRightsizingRecommendation: (c, i) =>
    c.getRightsizingRecommendation(i as GetRightsizingRecommendationRequest),
  GetSavingsPlanPurchaseRecommendationDetails: (c, i) =>
    c.getSavingsPlanPurchaseRecommendationDetails(
      i as GetSavingsPlanPurchaseRecommendationDetailsRequest
    ),
  GetSavingsPlansCoverage: (c, i) => c.getSavingsPlansCoverage(i as GetSavingsPlansCoverageRequest),
  GetSavingsPlansPurchaseRecommendation: (c, i) =>
    c.getSavingsPlansPurchaseRecommendation(i as GetSavingsPlansPurchaseRecommendationRequest),
  GetSavingsPlansUtilization: (c, i) =>
    c.getSavingsPlansUtilization(i as GetSavingsPlansUtilizationRequest),
  GetSavingsPlansUtilizationDetails: (c, i) =>
    c.getSavingsPlansUtilizationDetails(i as GetSavingsPlansUtilizationDetailsRequest),
  GetTags: (c, i) => c.getTags(i as GetTagsRequest),
  GetUsageForecast: (c, i) => c.getUsageForecast(i as GetUsageForecastRequest),
  ListCostAllocationTags: (c, i) => c.listCostAllocationTags(i as ListCostAllocationTagsRequest),
  ListCostCategoryDefinitions: (c, i) =>
    c.listCostCategoryDefinitions(i as ListCostCategoryDefinitionsRequest),
  ListSavingsPlansPurchaseRecommendationGeneration: (c, i) =>
    c.listSavingsPlansPurchaseRecommendationGeneration(
      i as ListSavingsPlansPurchaseRecommendationGenerationRequest
    ),
  ListTagsForResource: (c, i) => c.listTagsForResource(i as ListTagsForResourceRequest),
  ProvideAnomalyFeedback: (c, i) => c.provideAnomalyFeedback(i as ProvideAnomalyFeedbackRequest),
  StartSavingsPlansPurchaseRecommendationGeneration: (c) =>
    c.startSavingsPlansPurchaseRecommendationGeneration(),
  TagResource: (c, i) => c.tagResource(i as TagResourceRequest),
  UntagResource: (c, i) => c.untagResource(i as UntagResourceRequest),
  UpdateAnomalyMonitor: (c, i) => c.updateAnomalyMonitor(i as UpdateAnomalyMonitorRequest),
  UpdateAnomalySubscription: (c, i) =>
    c.updateAnomalySubscription(i as UpdateAnomalySubscriptionRequest),
  UpdateCostAllocationTagsStatus: (c, i) =>
    c.updateCostAllocationTagsStatus(i as UpdateCostAllocationTagsStatusRequest),
  UpdateCostCategoryDefinition: (c, i) =>
    c.updateCostCategoryDefinition(i as UpdateCostCategoryDefinitionRequest),
};

let sharedClient: CostExplorerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CostExplorerClient {
  if (sharedClient === null) {
    sharedClient = new CostExplorerClient();
  }
  return sharedClient;
}

function targetPath(name: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

function defineTool(
  name: OperationId,
  description: string,
  inputSchema: z.ZodTypeAny
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path: targetPath(name),
    inputSchema,
    handler: (input: unknown, client?: CostExplorerClient): Promise<unknown> => {
      assertBoundedPayload(input);
      const parsed = inputSchema.parse(input) as JsonObject;
      return INVOKERS[name](client ?? getSharedClient(), parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    "CreateAnomalyMonitor",
    "Creates a cost anomaly detection monitor with the requested type and specification.",
    z.object({ AnomalyMonitor: anomalyMonitorSchema, ResourceTags: resourceTagListSchema.optional() })
  ),
  defineTool(
    "CreateAnomalySubscription",
    "Adds an alert subscription to a cost anomaly detection monitor.",
    z.object({
      AnomalySubscription: anomalySubscriptionSchema,
      ResourceTags: resourceTagListSchema.optional(),
    })
  ),
  defineTool(
    "CreateCostCategoryDefinition",
    "Creates a new Cost Category with the requested name and rules.",
    z.object({
      Name: z.string().min(1).max(50).describe("Unique name of the Cost Category."),
      RuleVersion: costCategoryRuleVersionSchema,
      Rules: costCategoryRulesSchema,
      EffectiveStart: z
        .string()
        .max(25)
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(([+-]\d{2}:\d{2})|Z)$/)
        .optional()
        .describe("Billing start date of the Cost Category."),
      DefaultValue: z.string().min(1).max(50).optional().describe("Default cost category value."),
      SplitChargeRules: z.array(costCategorySplitChargeRuleSchema).min(1).max(10).optional(),
      ResourceTags: resourceTagListSchema.optional(),
    })
  ),
  defineTool(
    "DeleteAnomalyMonitor",
    "Deletes a cost anomaly monitor.",
    z.object({ MonitorArn: genericStringSchema.describe("Monitor to delete.") })
  ),
  defineTool(
    "DeleteAnomalySubscription",
    "Deletes a cost anomaly subscription.",
    z.object({ SubscriptionArn: genericStringSchema.describe("Subscription to delete.") })
  ),
  defineTool(
    "DeleteCostCategoryDefinition",
    "Deletes a Cost Category; expenses from this month forward are no longer categorized.",
    z.object({ CostCategoryArn: arnSchema.describe("Cost Category to delete.") })
  ),
  defineTool(
    "DescribeCostCategoryDefinition",
    "Returns the name, ARN, rules, definition and effective dates of a Cost Category.",
    z.object({
      CostCategoryArn: arnSchema.describe("Cost Category to describe."),
      EffectiveOn: z
        .string()
        .max(25)
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(([+-]\d{2}:\d{2})|Z)$/)
        .optional()
        .describe("Date the Cost Category was effective."),
    })
  ),
  defineTool(
    "GetAnomalies",
    "Retrieves cost anomalies detected during the specified date interval.",
    z.object({
      DateInterval: z
        .object({
          StartDate: yearMonthDaySchema.describe("First date to include."),
          EndDate: yearMonthDaySchema.optional().describe("Last date to include."),
        })
        .strict()
        .describe("Date range for anomaly retrieval."),
      MonitorArn: genericStringSchema.optional().describe("Restrict to one monitor ARN."),
      Feedback: z.enum(["YES", "NO", "PLANNED_ACTIVITY"]).optional().describe("Filter by feedback."),
      TotalImpact: z
        .object({
          NumericOperator: z
            .enum([
              "EQUAL",
              "GREATER_THAN_OR_EQUAL",
              "LESS_THAN_OR_EQUAL",
              "GREATER_THAN",
              "LESS_THAN",
              "BETWEEN",
            ])
            .describe("Comparison operator."),
          StartValue: z.number().describe("Lower bound dollar value."),
          EndValue: z.number().optional().describe("Upper bound dollar value."),
        })
        .strict()
        .optional()
        .describe("Filter by total impact."),
      NextPageToken: nextPageTokenSchema.optional(),
      MaxResults: pageSizeSchema.optional(),
    })
  ),
  defineTool(
    "GetAnomalyMonitors",
    "Retrieves the cost anomaly monitor definitions for your account.",
    z.object({
      MonitorArnList: monitorArnListSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
      MaxResults: pageSizeSchema.optional(),
    })
  ),
  defineTool(
    "GetAnomalySubscriptions",
    "Retrieves the cost anomaly subscription objects for your account.",
    z.object({
      SubscriptionArnList: z.array(arnSchema).max(100).optional().describe("Subscription ARNs to fetch."),
      MonitorArn: genericStringSchema.optional().describe("Restrict to one monitor ARN."),
      NextPageToken: nextPageTokenSchema.optional(),
      MaxResults: pageSizeSchema.optional(),
    })
  ),
  defineTool(
    "GetCostAndUsage",
    "Retrieves cost and usage metrics for a time period, filtered and grouped as requested.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Granularity: granularitySchema,
      Metrics: metricNamesSchema,
      Filter: expressionSchema.optional(),
      GroupBy: groupDefinitionsSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetCostAndUsageWithResources",
    "Retrieves cost and usage metrics with resource-level detail for the last 14 days.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema,
      Metrics: metricNamesSchema.optional(),
      GroupBy: groupDefinitionsSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetCostCategories",
    "Retrieves Cost Category names and values incurred cost for a time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      SearchString: searchStringSchema.optional(),
      CostCategoryName: z.string().min(1).max(50).optional().describe("Cost Category to query."),
      Filter: expressionSchema.optional(),
      SortBy: sortDefinitionsSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetCostForecast",
    "Retrieves a forecast of how much you will spend over a selected time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Metric: metricSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema.optional(),
      PredictionIntervalLevel: z
        .number()
        .int()
        .min(51)
        .max(99)
        .optional()
        .describe("Confidence level for the prediction interval."),
    })
  ),
  defineTool(
    "GetDimensionValues",
    "Retrieves all available filter values for a dimension over a time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Dimension: dimensionSchema,
      SearchString: searchStringSchema.optional(),
      Context: z
        .enum(["COST_AND_USAGE", "RESERVATIONS", "SAVINGS_PLANS"])
        .optional()
        .describe("Context in which to evaluate the dimension."),
      Filter: expressionSchema.optional(),
      SortBy: sortDefinitionsSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetReservationCoverage",
    "Retrieves reservation coverage for your account over a time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      GroupBy: groupDefinitionsSchema.optional(),
      Granularity: granularitySchema.optional(),
      Filter: expressionSchema.optional(),
      Metrics: metricNamesSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
      SortBy: sortDefinitionSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    })
  ),
  defineTool(
    "GetReservationPurchaseRecommendation",
    "Gets recommendations for reservation purchases for a service.",
    z.object({
      Service: genericStringSchema.describe("Service to get recommendations for."),
      AccountId: genericStringSchema.optional(),
      Filter: expressionSchema.optional(),
      AccountScope: z.enum(["PAYER", "LINKED"]).optional().describe("Account scope."),
      LookbackPeriodInDays: z
        .enum(["SEVEN_DAYS", "THIRTY_DAYS", "SIXTY_DAYS"])
        .optional()
        .describe("Lookback window."),
      TermInYears: z.enum(["ONE_YEAR", "THREE_YEARS"]).optional().describe("Reservation term."),
      PaymentOption: z
        .enum([
          "NO_UPFRONT",
          "PARTIAL_UPFRONT",
          "ALL_UPFRONT",
          "LIGHT_UTILIZATION",
          "MEDIUM_UTILIZATION",
          "HEAVY_UTILIZATION",
        ])
        .optional()
        .describe("Purchase option."),
      ServiceSpecification: z
        .object({
          EC2Specification: z
            .object({
              OfferingClass: z
                .enum(["STANDARD", "CONVERTIBLE"])
                .optional()
                .describe("Standard or convertible reservations."),
            })
            .strict()
            .optional()
            .describe("Amazon EC2 hardware specifications."),
        })
        .strict()
        .optional()
        .describe("Hardware specifications for the service."),
      PageSize: z.number().int().min(0).optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetReservationUtilization",
    "Retrieves reservation utilization for your account over a time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      GroupBy: groupDefinitionsSchema.optional(),
      Granularity: granularitySchema.optional(),
      Filter: expressionSchema.optional(),
      SortBy: sortDefinitionSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    })
  ),
  defineTool(
    "GetRightsizingRecommendation",
    "Creates recommendations that help you save cost on idle or underutilized instances.",
    z.object({
      Service: genericStringSchema.describe("Service; currently only AmazonEC2 is valid."),
      Filter: expressionSchema.optional(),
      Configuration: z
        .object({
          RecommendationTarget: z
            .enum(["SAME_INSTANCE_FAMILY", "CROSS_INSTANCE_FAMILY"])
            .describe("Whether to recommend within one instance family or across families."),
          BenefitsConsidered: z
            .boolean()
            .describe("Whether to consider Savings Plans or RI benefits in the savings estimate."),
        })
        .strict()
        .optional(),
      PageSize: z.number().int().min(0).optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetSavingsPlanPurchaseRecommendationDetails",
    "Retrieves the details for a Savings Plan recommendation.",
    z.object({
      RecommendationDetailId: z
        .string()
        .length(36)
        .regex(/^[\S\s]{8}-[\S\s]{4}-[\S\s]{4}-[\S\s]{4}-[\S\s]{12}$/)
        .describe("ID associated with the Savings Plan recommendation."),
    })
  ),
  defineTool(
    "GetSavingsPlansCoverage",
    "Retrieves Savings Plans coverage for your account.",
    z.object({
      TimePeriod: dateIntervalSchema,
      GroupBy: groupDefinitionsSchema.optional(),
      Granularity: granularitySchema.optional(),
      Filter: expressionSchema.optional(),
      Metrics: metricNamesSchema.optional(),
      NextToken: nextPageTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      SortBy: sortDefinitionSchema.optional(),
    })
  ),
  defineTool(
    "GetSavingsPlansPurchaseRecommendation",
    "Retrieves Savings Plans purchase recommendations for your account.",
    z.object({
      SavingsPlansType: z
        .enum(["COMPUTE_SP", "EC2_INSTANCE_SP", "SAGEMAKER_SP"])
        .describe("Savings Plans type."),
      TermInYears: z.enum(["ONE_YEAR", "THREE_YEARS"]).describe("Commitment term."),
      PaymentOption: z
        .enum([
          "NO_UPFRONT",
          "PARTIAL_UPFRONT",
          "ALL_UPFRONT",
          "LIGHT_UTILIZATION",
          "MEDIUM_UTILIZATION",
          "HEAVY_UTILIZATION",
        ])
        .describe("Payment option."),
      LookbackPeriodInDays: z
        .enum(["SEVEN_DAYS", "THIRTY_DAYS", "SIXTY_DAYS"])
        .describe("Lookback window."),
      AccountScope: z.enum(["PAYER", "LINKED"]).optional().describe("Account scope."),
      NextPageToken: nextPageTokenSchema.optional(),
      PageSize: z.number().int().min(0).optional(),
      Filter: expressionSchema.optional(),
    })
  ),
  defineTool(
    "GetSavingsPlansUtilization",
    "Retrieves Savings Plans utilization for your account across date ranges.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Granularity: granularitySchema.optional(),
      Filter: expressionSchema.optional(),
      SortBy: sortDefinitionSchema.optional(),
    })
  ),
  defineTool(
    "GetSavingsPlansUtilizationDetails",
    "Retrieves attribute data with aggregate utilization and savings for a time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Filter: expressionSchema.optional(),
      DataType: z
        .array(z.enum(["ATTRIBUTES", "UTILIZATION", "AMORTIZED_COMMITMENT", "SAVINGS"]))
        .max(10)
        .optional()
        .describe("Data types to include."),
      NextToken: nextPageTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      SortBy: sortDefinitionSchema.optional(),
    })
  ),
  defineTool(
    "GetTags",
    "Queries available tag keys and values for a specified period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      SearchString: searchStringSchema.optional(),
      TagKey: z.string().max(1024).optional().describe("Tag key to return values for."),
      Filter: expressionSchema.optional(),
      SortBy: sortDefinitionsSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "GetUsageForecast",
    "Retrieves a forecast of how much you will use over a selected time period.",
    z.object({
      TimePeriod: dateIntervalSchema,
      Metric: metricSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema.optional(),
      PredictionIntervalLevel: z
        .number()
        .int()
        .min(51)
        .max(99)
        .optional()
        .describe("Confidence level for the prediction interval."),
    })
  ),
  defineTool(
    "ListCostAllocationTags",
    "Lists cost allocation tags, optionally filtered by status, keys or type.",
    z.object({
      Status: z.enum(["Active", "Inactive"]).optional().describe("Tag status filter."),
      TagKeys: z.array(z.string().max(1024)).min(1).max(100).optional().describe("Tag keys filter."),
      Type: z.enum(["AWSGenerated", "UserDefined"]).optional().describe("Tag type filter."),
      NextToken: nextPageTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(1000).optional(),
    })
  ),
  defineTool(
    "ListCostCategoryDefinitions",
    "Lists all Cost Categories defined in the account, with pagination.",
    z.object({
      EffectiveOn: z
        .string()
        .max(25)
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(([+-]\d{2}:\d{2})|Z)$/)
        .optional()
        .describe("Only return Cost Categories effective on this date."),
      NextToken: nextPageTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
    })
  ),
  defineTool(
    "ListSavingsPlansPurchaseRecommendationGeneration",
    "Retrieves historical Savings Plans recommendation generations from the past 30 days.",
    z.object({
      GenerationStatus: z
        .enum(["SUCCEEDED", "PROCESSING", "FAILED"])
        .optional()
        .describe("Filter by generation status."),
      RecommendationIds: z
        .array(z.string().length(36))
        .max(100)
        .optional()
        .describe("Recommendation IDs."),
      PageSize: z.number().int().min(0).optional(),
      NextPageToken: nextPageTokenSchema.optional(),
    })
  ),
  defineTool(
    "ListTagsForResource",
    "Returns resource tags for the resource identified by its ARN.",
    z.object({ ResourceArn: arnSchema.describe("ARN of the resource.") })
  ),
  defineTool(
    "ProvideAnomalyFeedback",
    "Modifies the feedback property of a cost anomaly.",
    z.object({
      AnomalyId: genericStringSchema.describe("Cost anomaly ID."),
      Feedback: z.enum(["YES", "NO", "PLANNED_ACTIVITY"]).describe("Feedback for the anomaly."),
    })
  ),
  defineTool(
    "StartSavingsPlansPurchaseRecommendationGeneration",
    "Requests a fresh Savings Plans recommendation generation.",
    emptyInputSchema
  ),
  defineTool(
    "TagResource",
    "Adds one or more tags to a resource.",
    z.object({
      ResourceArn: arnSchema.describe("ARN of the resource."),
      ResourceTags: resourceTagListSchema,
    })
  ),
  defineTool(
    "UntagResource",
    "Removes one or more tags from a resource by tag key.",
    z.object({
      ResourceArn: arnSchema.describe("ARN of the resource."),
      ResourceTagKeys: z.array(z.string().max(1024)).min(1).max(200).describe("Tag keys to remove."),
    })
  ),
  defineTool(
    "UpdateAnomalyMonitor",
    "Updates an existing cost anomaly monitor.",
    z.object({
      MonitorArn: genericStringSchema.describe("Monitor ARN to update."),
      MonitorName: genericStringSchema.optional().describe("New monitor name."),
    })
  ),
  defineTool(
    "UpdateAnomalySubscription",
    "Updates an existing cost anomaly subscription; omitted fields are unchanged.",
    z.object({
      SubscriptionArn: genericStringSchema.describe("Subscription ARN to update."),
      Threshold: z.number().min(0).optional().describe("Absolute impact threshold in dollars."),
      Frequency: z
        .enum(["DAILY", "IMMEDIATE", "WEEKLY"])
        .optional()
        .describe("Notification frequency."),
      MonitorArnList: monitorArnListSchema.optional(),
      Subscribers: z.array(subscriberSchema).max(100).optional(),
      SubscriptionName: genericStringSchema.optional(),
      ThresholdExpression: expressionSchema.optional(),
    })
  ),
  defineTool(
    "UpdateCostAllocationTagsStatus",
    "Updates status for cost allocation tags in bulk, up to 20 at a time.",
    z.object({
      CostAllocationTagsStatus: z
        .array(costAllocationTagStatusEntrySchema)
        .min(1)
        .max(20)
        .describe("Tag status entries to apply."),
    })
  ),
  defineTool(
    "UpdateCostCategoryDefinition",
    "Updates an existing Cost Category definition and its rules.",
    z.object({
      CostCategoryArn: arnSchema.describe("Cost Category to update."),
      RuleVersion: costCategoryRuleVersionSchema,
      Rules: costCategoryRulesSchema,
      EffectiveStart: z
        .string()
        .max(25)
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(([+-]\d{2}:\d{2})|Z)$/)
        .optional()
        .describe("Billing start date of the Cost Category."),
      DefaultValue: z.string().min(1).max(50).optional().describe("Default cost category value."),
      SplitChargeRules: z.array(costCategorySplitChargeRuleSchema).min(1).max(10).optional(),
    })
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CostExplorerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
