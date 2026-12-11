import { z } from "zod";
import type { ReportConfigDefinition, ReportConfigFilter } from "./client";

/**
 * Strict Zod schemas for the Cost Management MCP tools.
 *
 * Every string is length bounded, every array is count bounded and recursive
 * filters are depth bounded so hostile payloads (ReDoS flavour, deep nesting,
 * oversized input) are refused before any work is done.
 */

/** Maximum nesting of a report filter expression. */
export const MAX_FILTER_DEPTH = 8;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01-preview");

const filterSchema = z
  .string()
  .min(1)
  .max(2_048)
  .optional()
  .describe(
    "Filter dimensions by properties/category, properties/usageStart or properties/usageEnd. Supported operators are 'eq', 'lt', 'gt', 'le', 'ge'."
  );

const expandSchema = z
  .string()
  .min(1)
  .max(1_024)
  .optional()
  .describe("Expand the properties/data within a dimension category. By default data is not included.");

const skiptokenSchema = z
  .string()
  .min(1)
  .max(4_096)
  .optional()
  .describe("Continuation token taken from the nextLink of a previous partial result.");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Limit the number of results to the most recent N dimension data.");

/** Query parameters shared by the dimension listing operations. */
export const dimensionsSchema = z
  .object({
    filter: filterSchema,
    expand: expandSchema,
    skiptoken: skiptokenSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Parameters of `Operations_List`. */
export const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const comparisonExpressionSchema = z
  .object({
    name: z.string().min(1).max(512).describe("The name of the column to use in comparison."),
    operator: z.enum(["In", "Contains"]).describe("The operator to use for comparison."),
    values: z
      .array(z.string().max(1_024))
      .min(1)
      .max(100)
      .describe("Array of values to use for comparison."),
  })
  .strict();

function filterDepth(filter: ReportConfigFilter, depth = 1): number {
  if (depth > MAX_FILTER_DEPTH) {
    return depth;
  }
  const children: ReportConfigFilter[] = [...(filter.and ?? []), ...(filter.or ?? [])];
  if (filter.not !== undefined) {
    children.push(filter.not);
  }
  let deepest = depth;
  for (const child of children) {
    deepest = Math.max(deepest, filterDepth(child, depth + 1));
  }
  return deepest;
}

/** Recursive report filter, bounded in depth and in breadth. */
export const reportFilterSchema: z.ZodType<ReportConfigFilter> = z.lazy(() =>
  z
    .object({
      and: z
        .array(reportFilterSchema)
        .min(2)
        .max(MAX_FILTER_DEPTH)
        .optional()
        .describe("The logical AND expression."),
      dimension: comparisonExpressionSchema.optional(),
      not: reportFilterSchema.optional(),
      or: z
        .array(reportFilterSchema)
        .min(2)
        .max(MAX_FILTER_DEPTH)
        .optional()
        .describe("The logical OR expression."),
      tag: comparisonExpressionSchema.optional(),
    })
    .strict()
    .refine((value) => filterDepth(value) <= MAX_FILTER_DEPTH, {
      message: `Filter nesting must not exceed ${MAX_FILTER_DEPTH} levels`,
    })
);

const aggregationSchema = z
  .object({
    function: z.enum(["Sum"]).describe("The name of the aggregation function to use."),
    name: z.string().min(1).max(512).describe("The name of the column to aggregate."),
  })
  .strict();

const datasetConfigurationSchema = z
  .object({
    columns: z
      .array(z.string().max(512))
      .max(100)
      .optional()
      .describe("Array of column names to include in the report."),
  })
  .strict();

const groupingSchema = z
  .object({
    name: z.string().min(1).max(512).describe("The name of the column to group."),
    type: z.enum(["Tag", "Dimension"]).describe("The type of the column in the report."),
  })
  .strict();

const sortingSchema = z
  .object({
    direction: z.enum(["Ascending", "Descending"]).optional().describe("Direction of sort."),
    name: z.string().min(1).max(512).describe("The name of the column to sort."),
  })
  .strict();

const datasetSchema = z
  .object({
    aggregation: z
      .record(aggregationSchema)
      .optional()
      .describe("Dictionary of aggregation expressions, keyed by the aggregated column alias."),
    configuration: datasetConfigurationSchema.optional(),
    filter: reportFilterSchema.optional(),
    granularity: z
      .enum(["Daily", "Monthly"])
      .optional()
      .describe("The granularity of rows in the report."),
    grouping: z.array(groupingSchema).max(2).optional().describe("Array of group by expressions."),
    sorting: z.array(sortingSchema).max(10).optional().describe("Array of order by expressions."),
  })
  .strict();

const timePeriodSchema = z
  .object({
    from: z.string().min(1).max(64).describe("The start date to pull data from (ISO 8601 date-time)."),
    to: z.string().min(1).max(64).describe("The end date to pull data to (ISO 8601 date-time)."),
  })
  .strict();

/** Body of a query or forecast operation. */
export const reportConfigDefinitionSchema: z.ZodType<ReportConfigDefinition> = z
  .object({
    dataset: datasetSchema.optional(),
    timePeriod: timePeriodSchema.optional(),
    timeframe: z
      .enum(["WeekToDate", "MonthToDate", "YearToDate", "Custom"])
      .describe("The time frame for pulling data for the report."),
    type: z.enum(["Usage"]).describe("The type of the report."),
  })
  .strict();

/** Parameters of a query or forecast operation. */
export const reportSchema = z
  .object({
    body: reportConfigDefinitionSchema.describe("Parameters supplied to the Query or Forecast operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();
