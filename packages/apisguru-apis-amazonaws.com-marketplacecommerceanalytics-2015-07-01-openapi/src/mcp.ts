/**
 * Semantic MCP server for AWS Marketplace Commerce Analytics (2015-07-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MarketplaceCommerceAnalyticsClient,
  type GenerateDataSetRequest,
  type GenerateDataSetResult,
  type JsonObject,
  type StartSupportDataExportRequest,
  type StartSupportDataExportResult,
} from "./client";

const DATA_SET_TYPES = [
  "customer_subscriber_hourly_monthly_subscriptions",
  "customer_subscriber_annual_subscriptions",
  "daily_business_usage_by_instance_type",
  "daily_business_fees",
  "daily_business_free_trial_conversions",
  "daily_business_new_instances",
  "daily_business_new_product_subscribers",
  "daily_business_canceled_product_subscribers",
  "monthly_revenue_billing_and_revenue_data",
  "monthly_revenue_annual_subscriptions",
  "monthly_revenue_field_demonstration_usage",
  "monthly_revenue_flexible_payment_schedule",
  "disbursed_amount_by_product",
  "disbursed_amount_by_product_with_uncollected_funds",
  "disbursed_amount_by_instance_hours",
  "disbursed_amount_by_customer_geo",
  "disbursed_amount_by_age_of_uncollected_funds",
  "disbursed_amount_by_age_of_disbursed_funds",
  "disbursed_amount_by_age_of_past_due_funds",
  "disbursed_amount_by_uncollected_funds_breakdown",
  "customer_profile_by_industry",
  "customer_profile_by_revenue",
  "customer_profile_by_geography",
  "sales_compensation_billed_revenue",
  "us_sales_and_use_tax_records",
] as const;

const SUPPORT_DATA_SET_TYPES = [
  "customer_support_contacts_data",
  "test_customer_support_contacts_data",
] as const;

const dateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 date-time, e.g. 2024-01-31T00:00:00Z.");

const roleNameArnSchema = z
  .string()
  .min(1)
  .describe("ARN of an IAM role allowed to write to S3 and publish to SNS.");

const bucketNameSchema = z
  .string()
  .min(1)
  .describe("Friendly name (not ARN) of the destination S3 bucket.");

const s3PrefixSchema = z
  .string()
  .describe("Optional key prefix inside the destination bucket, like a directory path.");

const snsTopicArnSchema = z
  .string()
  .min(1)
  .describe("ARN of the SNS topic notified when the data set is published or fails.");

const customerDefinedValuesSchema = z
  .record(z.string().min(1).max(255), z.string().min(1).max(255))
  .refine((value) => Object.keys(value).length >= 1 && Object.keys(value).length <= 5, {
    message: "customerDefinedValues must contain between 1 and 5 entries",
  })
  .describe("Up to five key-value pairs echoed back in the SNS notification and metadata file.");

/** Strict input schema of the GenerateDataSet MCP tool. */
export const generateDataSetInputSchema = z.object({
  dataSetType: z.enum(DATA_SET_TYPES).describe("The desired data set type."),
  dataSetPublicationDate: dateTimeSchema.describe(
    "Publication date of the data set; day granularity for daily sets, month granularity for monthly sets."
  ),
  roleNameArn: roleNameArnSchema,
  destinationS3BucketName: bucketNameSchema,
  snsTopicArn: snsTopicArnSchema,
  destinationS3Prefix: s3PrefixSchema.optional(),
  customerDefinedValues: customerDefinedValuesSchema.optional(),
});

/** Strict input schema of the StartSupportDataExport MCP tool. */
export const startSupportDataExportInputSchema = z.object({
  dataSetType: z
    .enum(SUPPORT_DATA_SET_TYPES)
    .describe("The support data set type written to the output CSV file."),
  fromDate: dateTimeSchema.describe(
    "Start date in UTC from which to retrieve the data set; only affects customer_support_contacts_data."
  ),
  roleNameArn: roleNameArnSchema,
  destinationS3BucketName: bucketNameSchema,
  snsTopicArn: snsTopicArnSchema,
  destinationS3Prefix: s3PrefixSchema.optional(),
  customerDefinedValues: customerDefinedValuesSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MarketplaceCommerceAnalyticsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (
    input: unknown,
    client?: MarketplaceCommerceAnalyticsClient
  ) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MarketplaceCommerceAnalyticsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: MarketplaceCommerceAnalyticsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MarketplaceCommerceAnalyticsClient {
  if (sharedClient === null) {
    sharedClient = new MarketplaceCommerceAnalyticsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (
      input: unknown,
      client?: MarketplaceCommerceAnalyticsClient
    ): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GenerateDataSet",
    description:
      "Publishes a Marketplace business intelligence data set to an S3 bucket and notifies an SNS topic, returning a request identifier.",
    method: "POST",
    path: "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.GenerateDataSet",
    inputSchema: generateDataSetInputSchema,
    handler: (input, client) =>
      client.generateDataSet(input as GenerateDataSetRequest) as Promise<GenerateDataSetResult>,
  }),
  defineTool({
    name: "StartSupportDataExport",
    description:
      "Publishes customer support contact data to an S3 bucket from a start date and notifies an SNS topic, returning a request identifier.",
    method: "POST",
    path: "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.StartSupportDataExport",
    inputSchema: startSupportDataExportInputSchema,
    handler: (input, client) =>
      client.startSupportDataExport(
        input as StartSupportDataExportRequest
      ) as Promise<StartSupportDataExportResult>,
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MarketplaceCommerceAnalyticsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
