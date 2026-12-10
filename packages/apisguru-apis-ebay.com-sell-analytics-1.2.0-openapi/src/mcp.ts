import { z } from "zod";
import {
  EbaySellAnalyticsClient,
  type ClientOptions,
  type FindSellerStandardsProfilesResponse,
  type GetCustomerServiceMetricResponse,
  type Report,
  type StandardsProfile,
} from "./client.js";

const marketplaceId = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Value for the X-EBAY-C-MARKETPLACE-ID request header, required for marketplaces outside the US (for example EBAY_GB)."
  );

export const GetCustomerServiceMetricInput = z
  .object({
    customerServiceMetricType: z
      .string()
      .min(1)
      .describe("Customer service metric type to evaluate: ITEM_NOT_AS_DESCRIBED or ITEM_NOT_RECEIVED."),
    evaluationType: z
      .string()
      .min(1)
      .describe("Evaluation period type: CURRENT (monthly evaluation) or PROJECTED (daily projection)."),
    evaluationMarketplaceId: z
      .string()
      .min(1)
      .describe("Marketplace ID the metric and benchmark data is evaluated for, for example EBAY_US."),
    marketplaceId,
  })
  .strict();

export const FindSellerStandardsProfilesInput = z.object({ marketplaceId }).strict();

export const GetSellerStandardsProfileInput = z
  .object({
    program: z
      .string()
      .min(1)
      .describe("Region program of the profile: PROGRAM_US, PROGRAM_UK, PROGRAM_DE or PROGRAM_GLOBAL."),
    cycle: z
      .string()
      .min(1)
      .describe("Evaluation cycle: CURRENT (last official evaluation) or PROJECTED (at request time)."),
    marketplaceId,
  })
  .strict();

export const GetTrafficReportInput = z
  .object({
    dimension: z
      .string()
      .min(1)
      .optional()
      .describe("Dimension applied to the report metrics, for example DAY or LISTING."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Report filters such as date_range:[YYYYMMDD..YYYYMMDD], marketplace_ids:{EBAY_US} and listing_ids:{id|id}."
      ),
    metric: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated metric list, for example LISTING_VIEWS_TOTAL,CLICK_THROUGH_RATE."),
    sort: z
      .string()
      .min(1)
      .optional()
      .describe("Metric used to sort the report; prefix with a minus sign for descending order."),
    marketplaceId,
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): EbaySellAnalyticsClient {
  return new EbaySellAnalyticsClient(options);
}

export function createGetCustomerServiceMetricTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetCustomerServiceMetricInput>, GetCustomerServiceMetricResponse> {
  return {
    name: "get_customer_service_metric",
    description:
      "Retrieve the seller's customer service metric values and peer benchmark rating for a metric type, evaluation period and marketplace.",
    method: "GET",
    path: "/customer_service_metric/{customer_service_metric_type}/{evaluation_type}",
    operationId: "getCustomerServiceMetric",
    inputSchema: GetCustomerServiceMetricInput,
    handler: async (input) => {
      const parsed = GetCustomerServiceMetricInput.parse(input);
      return clientFor(options).getCustomerServiceMetric(parsed);
    },
  };
}

export function createFindSellerStandardsProfilesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FindSellerStandardsProfilesInput>, FindSellerStandardsProfilesResponse> {
  return {
    name: "find_seller_standards_profiles",
    description:
      "Retrieve every seller standards profile for the seller, each distinguished by program and evaluation cycle.",
    method: "GET",
    path: "/seller_standards_profile",
    operationId: "findSellerStandardsProfiles",
    inputSchema: FindSellerStandardsProfilesInput,
    handler: async (input) => {
      const parsed = FindSellerStandardsProfilesInput.parse(input);
      return clientFor(options).findSellerStandardsProfiles(parsed.marketplaceId);
    },
  };
}

export function createGetSellerStandardsProfileTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSellerStandardsProfileInput>, StandardsProfile> {
  return {
    name: "get_seller_standards_profile",
    description:
      "Retrieve a single seller standards profile, including its metrics and overall standards level, for a program and cycle.",
    method: "GET",
    path: "/seller_standards_profile/{program}/{cycle}",
    operationId: "getSellerStandardsProfile",
    inputSchema: GetSellerStandardsProfileInput,
    handler: async (input) => {
      const parsed = GetSellerStandardsProfileInput.parse(input);
      return clientFor(options).getSellerStandardsProfile(parsed);
    },
  };
}

export function createGetTrafficReportTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetTrafficReportInput>, Report> {
  return {
    name: "get_traffic_report",
    description:
      "Retrieve a traffic report showing listing impressions, views, click-through rate, sales conversion rate and transactions for a date range.",
    method: "GET",
    path: "/traffic_report",
    operationId: "getTrafficReport",
    inputSchema: GetTrafficReportInput,
    handler: async (input) => {
      const parsed = GetTrafficReportInput.parse(input);
      return clientFor(options).getTrafficReport(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetCustomerServiceMetricTool() as McpTool<unknown, unknown>,
  createFindSellerStandardsProfilesTool() as McpTool<unknown, unknown>,
  createGetSellerStandardsProfileTool() as McpTool<unknown, unknown>,
  createGetTrafficReportTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
