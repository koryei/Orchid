/**
 * Parameter descriptors and summaries of every MCP tool.
 *
 * One entry per operation: which parameters are required, which are optional
 * and what Zod schema validates each of them. The tool objects themselves are
 * assembled from this table by `mcp.ts`, so adding an operation is one row.
 */
import { z } from "zod";
import type { OperationId } from "./endpoints";
import {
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
} from "./mcp-vocabulary";

type SchemaMap = Record<string, z.ZodTypeAny>;

/** Required and optional parameters of one tool. */
export interface ToolSchema {
  readonly required: SchemaMap;
  readonly optional: SchemaMap;
}

const none: SchemaMap = {};

const feedbackSchema = z
  .enum(["YES", "NO", "PLANNED_ACTIVITY"])
  .describe("Feedback for the cost anomaly.");

const accountScopeSchema = z.enum(["PAYER", "LINKED"]).describe("Account scope of the request.");

const lookbackSchema = z
  .enum(["SEVEN_DAYS", "THIRTY_DAYS", "SIXTY_DAYS"])
  .describe("Lookback window in days.");

const termInYearsSchema = z.enum(["ONE_YEAR", "THREE_YEARS"]).describe("Commitment term.");

const paymentOptionSchema = z
  .enum([
    "NO_UPFRONT",
    "PARTIAL_UPFRONT",
    "ALL_UPFRONT",
    "LIGHT_UTILIZATION",
    "MEDIUM_UTILIZATION",
    "HEAVY_UTILIZATION",
  ])
  .describe("Payment option of the commitment.");

const nonNegativeIntegerSchema = z.number().int().min(0).describe("Non-negative integer.");

const predictionIntervalSchema = z
  .number()
  .int()
  .min(51)
  .max(99)
  .describe("Confidence level for the prediction interval.");

/** Tool parameter descriptors, one entry per operation. */
export const TOOL_SCHEMAS: Record<OperationId, ToolSchema> = {
  CreateAnomalyMonitor: {
    required: { AnomalyMonitor: anomalyMonitorSchema },
    optional: { ResourceTags: resourceTagListSchema },
  },
  CreateAnomalySubscription: {
    required: { AnomalySubscription: anomalySubscriptionSchema },
    optional: { ResourceTags: resourceTagListSchema },
  },
  CreateCostCategoryDefinition: {
    required: {
      Name: z.string().min(1).max(50).describe("Unique name of the Cost Category."),
      RuleVersion: costCategoryRuleVersionSchema,
      Rules: costCategoryRulesSchema,
    },
    optional: {
      EffectiveStart: zonedDateTimeSchema,
      DefaultValue: z.string().min(1).max(50).describe("Default cost category value."),
      SplitChargeRules: z.array(costCategorySplitChargeRuleSchema).min(1).max(10),
      ResourceTags: resourceTagListSchema,
    },
  },
  DeleteAnomalyMonitor: {
    required: { MonitorArn: genericStringSchema.describe("Monitor to delete.") },
    optional: none,
  },
  DeleteAnomalySubscription: {
    required: { SubscriptionArn: genericStringSchema.describe("Subscription to delete.") },
    optional: none,
  },
  DeleteCostCategoryDefinition: {
    required: { CostCategoryArn: costCategoryArnSchema.describe("Cost Category to delete.") },
    optional: none,
  },
  DescribeCostCategoryDefinition: {
    required: { CostCategoryArn: costCategoryArnSchema.describe("Cost Category to describe.") },
    optional: {
      EffectiveOn: zonedDateTimeSchema.describe("Date the Cost Category was effective."),
    },
  },
  GetAnomalies: {
    required: {
      DateInterval: z
        .object({
          StartDate: yearMonthDaySchema.describe("First date to include."),
          EndDate: yearMonthDaySchema.optional().describe("Last date to include."),
        })
        .strict()
        .describe("Date range for anomaly retrieval."),
    },
    optional: {
      MonitorArn: genericStringSchema.describe("Restrict to one monitor ARN."),
      Feedback: feedbackSchema,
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
          EndValue: z.number().describe("Upper bound dollar value."),
        })
        .strict()
        .describe("Filter by total impact."),
      NextPageToken: nextPageTokenSchema,
      MaxResults: pageSizeSchema,
    },
  },
  GetAnomalyMonitors: {
    required: none,
    optional: {
      MonitorArnList: monitorArnListSchema,
      NextPageToken: nextPageTokenSchema,
      MaxResults: pageSizeSchema,
    },
  },
  GetAnomalySubscriptions: {
    required: none,
    optional: {
      SubscriptionArnList: z.array(arnSchema).max(100).describe("Subscription ARNs to fetch."),
      MonitorArn: genericStringSchema.describe("Restrict to one monitor ARN."),
      NextPageToken: nextPageTokenSchema,
      MaxResults: pageSizeSchema,
    },
  },
  GetCostAndUsage: {
    required: {
      TimePeriod: dateIntervalSchema,
      Granularity: granularitySchema,
      Metrics: metricNamesSchema,
    },
    optional: {
      Filter: expressionSchema,
      GroupBy: groupDefinitionsSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetCostAndUsageWithResources: {
    required: {
      TimePeriod: dateIntervalSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema,
    },
    optional: {
      Metrics: metricNamesSchema,
      GroupBy: groupDefinitionsSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetCostCategories: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      SearchString: searchStringSchema,
      CostCategoryName: z.string().min(1).max(50).describe("Cost Category to query."),
      Filter: expressionSchema,
      SortBy: sortDefinitionsSchema,
      MaxResults: maxResultsSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetCostForecast: {
    required: {
      TimePeriod: dateIntervalSchema,
      Metric: metricSchema,
      Granularity: granularitySchema,
    },
    optional: { Filter: expressionSchema, PredictionIntervalLevel: predictionIntervalSchema },
  },
  GetDimensionValues: {
    required: { TimePeriod: dateIntervalSchema, Dimension: dimensionSchema },
    optional: {
      SearchString: searchStringSchema,
      Context: z
        .enum(["COST_AND_USAGE", "RESERVATIONS", "SAVINGS_PLANS"])
        .describe("Context in which to evaluate the dimension."),
      Filter: expressionSchema,
      SortBy: sortDefinitionsSchema,
      MaxResults: maxResultsSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetReservationCoverage: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      GroupBy: groupDefinitionsSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema,
      Metrics: metricNamesSchema,
      NextPageToken: nextPageTokenSchema,
      SortBy: sortDefinitionSchema,
      MaxResults: maxResultsSchema,
    },
  },
  GetReservationPurchaseRecommendation: {
    required: { Service: genericStringSchema.describe("Service to get recommendations for.") },
    optional: {
      AccountId: genericStringSchema,
      Filter: expressionSchema,
      AccountScope: accountScopeSchema,
      LookbackPeriodInDays: lookbackSchema,
      TermInYears: termInYearsSchema,
      PaymentOption: paymentOptionSchema,
      ServiceSpecification: z
        .object({
          EC2Specification: z
            .object({
              OfferingClass: z
                .enum(["STANDARD", "CONVERTIBLE"])
                .describe("Standard or convertible reservations."),
            })
            .strict()
            .describe("Amazon EC2 hardware specifications."),
        })
        .strict()
        .describe("Hardware specifications for the service."),
      PageSize: nonNegativeIntegerSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetReservationUtilization: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      GroupBy: groupDefinitionsSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema,
      SortBy: sortDefinitionSchema,
      NextPageToken: nextPageTokenSchema,
      MaxResults: maxResultsSchema,
    },
  },
  GetRightsizingRecommendation: {
    required: { Service: genericStringSchema.describe("Service; currently only AmazonEC2 is valid.") },
    optional: {
      Filter: expressionSchema,
      Configuration: z
        .object({
          RecommendationTarget: z
            .enum(["SAME_INSTANCE_FAMILY", "CROSS_INSTANCE_FAMILY"])
            .describe("Whether to recommend within one instance family or across families."),
          BenefitsConsidered: z
            .boolean()
            .describe("Whether to consider Savings Plans or RI benefits in the savings estimate."),
        })
        .strict(),
      PageSize: nonNegativeIntegerSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetSavingsPlanPurchaseRecommendationDetails: {
    required: {
      RecommendationDetailId: z
        .string()
        .length(36)
        .regex(/^[\S\s]{8}-[\S\s]{4}-[\S\s]{4}-[\S\s]{4}-[\S\s]{12}$/)
        .describe("ID associated with the Savings Plan recommendation."),
    },
    optional: none,
  },
  GetSavingsPlansCoverage: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      GroupBy: groupDefinitionsSchema,
      Granularity: granularitySchema,
      Filter: expressionSchema,
      Metrics: metricNamesSchema,
      NextToken: nextPageTokenSchema,
      MaxResults: maxResultsSchema,
      SortBy: sortDefinitionSchema,
    },
  },
  GetSavingsPlansPurchaseRecommendation: {
    required: {
      SavingsPlansType: z
        .enum(["COMPUTE_SP", "EC2_INSTANCE_SP", "SAGEMAKER_SP"])
        .describe("Savings Plans type."),
      TermInYears: termInYearsSchema,
      PaymentOption: paymentOptionSchema,
      LookbackPeriodInDays: lookbackSchema,
    },
    optional: {
      AccountScope: accountScopeSchema,
      NextPageToken: nextPageTokenSchema,
      PageSize: nonNegativeIntegerSchema,
      Filter: expressionSchema,
    },
  },
  GetSavingsPlansUtilization: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      Granularity: granularitySchema,
      Filter: expressionSchema,
      SortBy: sortDefinitionSchema,
    },
  },
  GetSavingsPlansUtilizationDetails: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      Filter: expressionSchema,
      DataType: z
        .array(z.enum(["ATTRIBUTES", "UTILIZATION", "AMORTIZED_COMMITMENT", "SAVINGS"]))
        .max(10)
        .describe("Data types to include."),
      NextToken: nextPageTokenSchema,
      MaxResults: maxResultsSchema,
      SortBy: sortDefinitionSchema,
    },
  },
  GetTags: {
    required: { TimePeriod: dateIntervalSchema },
    optional: {
      SearchString: searchStringSchema,
      TagKey: z.string().max(1024).describe("Tag key to return values for."),
      Filter: expressionSchema,
      SortBy: sortDefinitionsSchema,
      MaxResults: maxResultsSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  GetUsageForecast: {
    required: {
      TimePeriod: dateIntervalSchema,
      Metric: metricSchema,
      Granularity: granularitySchema,
    },
    optional: { Filter: expressionSchema, PredictionIntervalLevel: predictionIntervalSchema },
  },
  ListCostAllocationTags: {
    required: none,
    optional: {
      Status: z.enum(["Active", "Inactive"]).describe("Tag status filter."),
      TagKeys: z.array(z.string().max(1024)).min(1).max(100).describe("Tag keys filter."),
      Type: z.enum(["AWSGenerated", "UserDefined"]).describe("Tag type filter."),
      NextToken: nextPageTokenSchema,
      MaxResults: z.number().int().min(1).max(1000).describe("Maximum number of tags to return."),
    },
  },
  ListCostCategoryDefinitions: {
    required: none,
    optional: {
      EffectiveOn: zonedDateTimeSchema.describe("Only return Cost Categories effective on this date."),
      NextToken: nextPageTokenSchema,
      MaxResults: z.number().int().min(1).max(100).describe("Maximum number of entries to return."),
    },
  },
  ListSavingsPlansPurchaseRecommendationGeneration: {
    required: none,
    optional: {
      GenerationStatus: z
        .enum(["SUCCEEDED", "PROCESSING", "FAILED"])
        .describe("Filter by generation status."),
      RecommendationIds: z.array(z.string().length(36)).max(100).describe("Recommendation IDs."),
      PageSize: nonNegativeIntegerSchema,
      NextPageToken: nextPageTokenSchema,
    },
  },
  ListTagsForResource: {
    required: { ResourceArn: arnSchema.describe("ARN of the resource.") },
    optional: none,
  },
  ProvideAnomalyFeedback: {
    required: {
      AnomalyId: genericStringSchema.describe("Cost anomaly ID."),
      Feedback: feedbackSchema,
    },
    optional: none,
  },
  StartSavingsPlansPurchaseRecommendationGeneration: {
    required: { Input: emptyInputSchema },
    optional: none,
  },
  TagResource: {
    required: {
      ResourceArn: arnSchema.describe("ARN of the resource."),
      ResourceTags: resourceTagListSchema,
    },
    optional: none,
  },
  UntagResource: {
    required: {
      ResourceArn: arnSchema.describe("ARN of the resource."),
      ResourceTagKeys: z.array(z.string().max(1024)).min(1).max(200).describe("Tag keys to remove."),
    },
    optional: none,
  },
  UpdateAnomalyMonitor: {
    required: { MonitorArn: genericStringSchema.describe("Monitor ARN to update.") },
    optional: { MonitorName: genericStringSchema.describe("New monitor name.") },
  },
  UpdateAnomalySubscription: {
    required: { SubscriptionArn: genericStringSchema.describe("Subscription ARN to update.") },
    optional: {
      Threshold: z.number().min(0).describe("Absolute impact threshold in dollars."),
      Frequency: z.enum(["DAILY", "IMMEDIATE", "WEEKLY"]).describe("Notification frequency."),
      MonitorArnList: monitorArnListSchema,
      Subscribers: z.array(subscriberSchema).max(100),
      SubscriptionName: genericStringSchema,
      ThresholdExpression: expressionSchema,
    },
  },
  UpdateCostAllocationTagsStatus: {
    required: {
      CostAllocationTagsStatus: z
        .array(costAllocationTagStatusEntrySchema)
        .min(1)
        .max(20)
        .describe("Tag status entries to apply."),
    },
    optional: none,
  },
  UpdateCostCategoryDefinition: {
    required: {
      CostCategoryArn: costCategoryArnSchema.describe("Cost Category to update."),
      RuleVersion: costCategoryRuleVersionSchema,
      Rules: costCategoryRulesSchema,
    },
    optional: {
      EffectiveStart: zonedDateTimeSchema,
      DefaultValue: z.string().min(1).max(50).describe("Default cost category value."),
      SplitChargeRules: z.array(costCategorySplitChargeRuleSchema).min(1).max(10),
    },
  },
};

/** One-line summary of each tool, used as its MCP description. */
export const TOOL_SUMMARIES: Record<OperationId, string> = {
  CreateAnomalyMonitor: "Creates a cost anomaly detection monitor with the requested type and specification.",
  CreateAnomalySubscription: "Adds an alert subscription to a cost anomaly detection monitor.",
  CreateCostCategoryDefinition: "Creates a new Cost Category with the requested name and rules.",
  DeleteAnomalyMonitor: "Deletes a cost anomaly monitor.",
  DeleteAnomalySubscription: "Deletes a cost anomaly subscription.",
  DeleteCostCategoryDefinition: "Deletes a Cost Category; expenses from this month forward are no longer categorized.",
  DescribeCostCategoryDefinition: "Returns the name, ARN, rules, definition and effective dates of a Cost Category.",
  GetAnomalies: "Retrieves cost anomalies detected during the specified date interval.",
  GetAnomalyMonitors: "Retrieves the cost anomaly monitor definitions for your account.",
  GetAnomalySubscriptions: "Retrieves the cost anomaly subscription objects for your account.",
  GetCostAndUsage: "Retrieves cost and usage metrics for a time period, filtered and grouped as requested.",
  GetCostAndUsageWithResources: "Retrieves cost and usage metrics with resource-level detail for the last 14 days.",
  GetCostCategories: "Retrieves Cost Category names and values incurred cost for a time period.",
  GetCostForecast: "Retrieves a forecast of how much you will spend over a selected time period.",
  GetDimensionValues: "Retrieves all available filter values for a dimension over a time period.",
  GetReservationCoverage: "Retrieves reservation coverage for your account over a time period.",
  GetReservationPurchaseRecommendation: "Gets recommendations for reservation purchases for a service.",
  GetReservationUtilization: "Retrieves reservation utilization for your account over a time period.",
  GetRightsizingRecommendation: "Creates recommendations that help you save cost on idle or underutilized instances.",
  GetSavingsPlanPurchaseRecommendationDetails: "Retrieves the details for a Savings Plan recommendation.",
  GetSavingsPlansCoverage: "Retrieves Savings Plans coverage for your account.",
  GetSavingsPlansPurchaseRecommendation: "Retrieves Savings Plans purchase recommendations for your account.",
  GetSavingsPlansUtilization: "Retrieves Savings Plans utilization for your account across date ranges.",
  GetSavingsPlansUtilizationDetails: "Retrieves attribute data with aggregate utilization and savings for a time period.",
  GetTags: "Queries available tag keys and values for a specified period.",
  GetUsageForecast: "Retrieves a forecast of how much you will use over a selected time period.",
  ListCostAllocationTags: "Lists cost allocation tags, optionally filtered by status, keys or type.",
  ListCostCategoryDefinitions: "Lists all Cost Categories defined in the account, with pagination.",
  ListSavingsPlansPurchaseRecommendationGeneration: "Retrieves historical Savings Plans recommendation generations from the past 30 days.",
  ListTagsForResource: "Returns resource tags for the resource identified by its ARN.",
  ProvideAnomalyFeedback: "Modifies the feedback property of a cost anomaly.",
  StartSavingsPlansPurchaseRecommendationGeneration: "Requests a fresh Savings Plans recommendation generation.",
  TagResource: "Adds one or more tags to a resource.",
  UntagResource: "Removes one or more tags from a resource by tag key.",
  UpdateAnomalyMonitor: "Updates an existing cost anomaly monitor.",
  UpdateAnomalySubscription: "Updates an existing cost anomaly subscription; omitted fields are unchanged.",
  UpdateCostAllocationTagsStatus: "Updates status for cost allocation tags in bulk, up to 20 at a time.",
  UpdateCostCategoryDefinition: "Updates an existing Cost Category definition and its rules.",
};
