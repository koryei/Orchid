import { z } from "zod";
import { EbayMarketingClient, type ClientOptions } from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export interface ToolDefinition {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams?: readonly string[];
  readonly query?: readonly string[];
  readonly requiredQuery?: readonly string[];
  readonly body?: boolean;
  readonly accept?: string;
}

export const MARKETPLACE_HEADER =
  "Optional X-EBAY-C-MARKETPLACE-ID header value (for example EBAY_US or EBAY_GB).";
export const CONTENT_LANGUAGE_HEADER =
  "Optional Content-Language header value (for example en-US).";

export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    operationId: "getCampaigns",
    name: "get_campaigns",
    description:
      "Retrieves all of the seller's Promoted Listings campaigns, filterable by name, status, funding model and date ranges.",
    method: "GET",
    path: "/ad_campaign",
    query: [
      "campaign_name",
      "campaign_status",
      "end_date_range",
      "funding_strategy",
      "limit",
      "offset",
      "start_date_range",
    ],
  },
  {
    operationId: "createCampaign",
    name: "create_campaign",
    description:
      "Creates a Promoted Listings ad campaign, optionally with rules that select listings automatically.",
    method: "POST",
    path: "/ad_campaign",
    body: true,
  },
  {
    operationId: "findCampaignByAdReference",
    name: "find_campaign_by_ad_reference",
    description:
      "Finds the campaigns that contain the ad for a listing ID or an inventory reference pair.",
    method: "GET",
    path: "/ad_campaign/find_campaign_by_ad_reference",
    query: ["inventory_reference_id", "inventory_reference_type", "listing_id"],
  },
  {
    operationId: "getCampaignByName",
    name: "get_campaign_by_name",
    description: "Retrieves a single campaign by its exact, case-sensitive campaign name.",
    method: "GET",
    path: "/ad_campaign/get_campaign_by_name",
    query: ["campaign_name"],
    requiredQuery: ["campaign_name"],
  },
  {
    operationId: "deleteCampaign",
    name: "delete_campaign",
    description: "Deletes an ended campaign identified by its campaign ID.",
    method: "DELETE",
    path: "/ad_campaign/{campaign_id}",
    pathParams: ["campaign_id"],
  },
  {
    operationId: "getCampaign",
    name: "get_campaign",
    description: "Retrieves the details of a single campaign, including its selection rules.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}",
    pathParams: ["campaign_id"],
  },
  {
    operationId: "getAds",
    name: "get_ads",
    description:
      "Retrieves the ads associated with a campaign, paginated and filterable by ad status, ad group or listing IDs.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/ad",
    pathParams: ["campaign_id"],
    query: ["ad_group_ids", "ad_status", "limit", "listing_ids", "offset"],
  },
  {
    operationId: "createAdByListingId",
    name: "create_ad_by_listing_id",
    description: "Creates an ad for a listing, or for an ad group, inside an existing campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "deleteAd",
    name: "delete_ad",
    description: "Removes an ad from a campaign using the campaign ID and ad ID.",
    method: "DELETE",
    path: "/ad_campaign/{campaign_id}/ad/{ad_id}",
    pathParams: ["campaign_id", "ad_id"],
  },
  {
    operationId: "getAd",
    name: "get_ad",
    description: "Retrieves a single ad from a campaign using the campaign ID and ad ID.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/ad/{ad_id}",
    pathParams: ["campaign_id", "ad_id"],
  },
  {
    operationId: "updateBid",
    name: "update_bid",
    description: "Updates the bid percentage (ad rate) of a Cost Per Sale ad in a campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad/{ad_id}/update_bid",
    pathParams: ["campaign_id", "ad_id"],
    body: true,
  },
  {
    operationId: "getAdGroups",
    name: "get_ad_groups",
    description:
      "Retrieves the ad groups of a campaign, filterable by ad group status with pagination.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/ad_group",
    pathParams: ["campaign_id"],
    query: ["ad_group_status", "limit", "offset"],
  },
  {
    operationId: "createAdGroup",
    name: "create_ad_group",
    description: "Adds an ad group with a default bid to an existing Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad_group",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "getAdGroup",
    name: "get_ad_group",
    description: "Retrieves the details, default bid and status of one ad group.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}",
    pathParams: ["campaign_id", "ad_group_id"],
  },
  {
    operationId: "updateAdGroup",
    name: "update_ad_group",
    description: "Updates the default bid, name or status of an ad group.",
    method: "PUT",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}",
    pathParams: ["campaign_id", "ad_group_id"],
    body: true,
  },
  {
    operationId: "suggestBids",
    name: "suggest_bids",
    description: "Returns suggested bids for a list of keywords and match types in an ad group.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}/suggest_bids",
    pathParams: ["campaign_id", "ad_group_id"],
    body: true,
  },
  {
    operationId: "suggestKeywords",
    name: "suggest_keywords",
    description: "Returns keyword ideas to target for an ad group in a Promoted Listings campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}/suggest_keywords",
    pathParams: ["campaign_id", "ad_group_id"],
    body: true,
  },
  {
    operationId: "bulkCreateAdsByInventoryReference",
    name: "bulk_create_ads_by_inventory_reference",
    description: "Creates multiple ads for Inventory API reference IDs in an existing campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_create_ads_by_inventory_reference",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkCreateAdsByListingId",
    name: "bulk_create_ads_by_listing_id",
    description: "Creates multiple ads for listing IDs, up to 500 per call, in an existing campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_create_ads_by_listing_id",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkCreateKeyword",
    name: "bulk_create_keyword",
    description: "Adds keywords in bulk to an ad group of a Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_create_keyword",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkDeleteAdsByInventoryReference",
    name: "bulk_delete_ads_by_inventory_reference",
    description: "Deletes a set of ads identified by inventory reference IDs from a campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_delete_ads_by_inventory_reference",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkDeleteAdsByListingId",
    name: "bulk_delete_ads_by_listing_id",
    description: "Deletes a set of ads identified by listing IDs from a campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_delete_ads_by_listing_id",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkUpdateAdsBidByInventoryReference",
    name: "bulk_update_ads_bid_by_inventory_reference",
    description: "Updates bid percentages for a set of ads identified by inventory reference IDs.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_bid_by_inventory_reference",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkUpdateAdsBidByListingId",
    name: "bulk_update_ads_bid_by_listing_id",
    description: "Updates bid percentages for a set of ads identified by listing IDs.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_bid_by_listing_id",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkUpdateAdsStatus",
    name: "bulk_update_ads_status",
    description: "Updates the status of ads in bulk for a Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_status",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkUpdateAdsStatusByListingId",
    name: "bulk_update_ads_status_by_listing_id",
    description: "Updates the status of ads in bulk based on listing ID values.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_status_by_listing_id",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "bulkUpdateKeyword",
    name: "bulk_update_keyword",
    description: "Updates bids and statuses of keywords in bulk for a Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_keyword",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "cloneCampaign",
    name: "clone_campaign",
    description: "Clones an ended rules-based campaign criterion into a new campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/clone",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "createAdsByInventoryReference",
    name: "create_ads_by_inventory_reference",
    description: "Creates an ad for an Inventory API reference ID in an existing campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/create_ads_by_inventory_reference",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "deleteAdsByInventoryReference",
    name: "delete_ads_by_inventory_reference",
    description: "Deletes ads for inventory reference IDs associated with a campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/delete_ads_by_inventory_reference",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "endCampaign",
    name: "end_campaign",
    description: "Ends an active or paused campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/end",
    pathParams: ["campaign_id"],
  },
  {
    operationId: "getAdsByInventoryReference",
    name: "get_ads_by_inventory_reference",
    description: "Retrieves ads for an inventory reference ID and type pair from a campaign.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/get_ads_by_inventory_reference",
    pathParams: ["campaign_id"],
    query: ["inventory_reference_id", "inventory_reference_type"],
    requiredQuery: ["inventory_reference_id", "inventory_reference_type"],
  },
  {
    operationId: "getKeywords",
    name: "get_keywords",
    description:
      "Retrieves the keywords of a Cost Per Click campaign, filterable by ad group IDs and keyword status.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/keyword",
    pathParams: ["campaign_id"],
    query: ["ad_group_ids", "keyword_status", "limit", "offset"],
  },
  {
    operationId: "createKeyword",
    name: "create_keyword",
    description: "Creates a keyword for an ad group of an existing Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/keyword",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "getKeyword",
    name: "get_keyword",
    description: "Retrieves a single keyword by campaign ID and keyword ID.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/keyword/{keyword_id}",
    pathParams: ["campaign_id", "keyword_id"],
  },
  {
    operationId: "updateKeyword",
    name: "update_keyword",
    description: "Updates the bid or status of a keyword.",
    method: "PUT",
    path: "/ad_campaign/{campaign_id}/keyword/{keyword_id}",
    pathParams: ["campaign_id", "keyword_id"],
    body: true,
  },
  {
    operationId: "pauseCampaign",
    name: "pause_campaign",
    description: "Pauses an active campaign so it can be resumed later.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/pause",
    pathParams: ["campaign_id"],
  },
  {
    operationId: "resumeCampaign",
    name: "resume_campaign",
    description: "Resumes a paused campaign whose end date is in the future.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/resume",
    pathParams: ["campaign_id"],
  },
  {
    operationId: "suggestItems",
    name: "suggest_items",
    description: "Returns listing ideas that can be targeted by a Promoted Listings campaign.",
    method: "GET",
    path: "/ad_campaign/{campaign_id}/suggest_items",
    pathParams: ["campaign_id"],
    query: ["category_ids", "limit", "offset"],
  },
  {
    operationId: "updateAdRateStrategy",
    name: "update_ad_rate_strategy",
    description: "Updates the ad rate strategy (fixed or dynamic) of a Cost Per Sale campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/update_ad_rate_strategy",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "updateCampaignBudget",
    name: "update_campaign_budget",
    description: "Updates the daily budget of a Cost Per Click campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/update_campaign_budget",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "updateCampaignIdentification",
    name: "update_campaign_identification",
    description: "Updates the campaign name and the start and end dates of a campaign.",
    method: "POST",
    path: "/ad_campaign/{campaign_id}/update_campaign_identification",
    pathParams: ["campaign_id"],
    body: true,
  },
  {
    operationId: "getReport",
    name: "get_report",
    description: "Downloads a Promoted Listings report by report ID.",
    method: "GET",
    path: "/ad_report/{report_id}",
    pathParams: ["report_id"],
    accept: "text/tab-separated-values",
  },
  {
    operationId: "getReportMetadata",
    name: "get_report_metadata",
    description: "Retrieves the metadata for every Promoted Listings report type.",
    method: "GET",
    path: "/ad_report_metadata",
  },
  {
    operationId: "getReportMetadataForReportType",
    name: "get_report_metadata_for_report_type",
    description: "Retrieves the metadata for a single Promoted Listings report type.",
    method: "GET",
    path: "/ad_report_metadata/{report_type}",
    pathParams: ["report_type"],
  },
  {
    operationId: "getReportTasks",
    name: "get_report_tasks",
    description: "Lists the report tasks of a seller, filterable by report task statuses.",
    method: "GET",
    path: "/ad_report_task",
    query: ["limit", "offset", "report_task_statuses"],
  },
  {
    operationId: "createReportTask",
    name: "create_report_task",
    description: "Creates a report task that generates a Promoted Listings report.",
    method: "POST",
    path: "/ad_report_task",
    body: true,
  },
  {
    operationId: "deleteReportTask",
    name: "delete_report_task",
    description: "Deletes a report task and the reports it generated.",
    method: "DELETE",
    path: "/ad_report_task/{report_task_id}",
    pathParams: ["report_task_id"],
  },
  {
    operationId: "getReportTask",
    name: "get_report_task",
    description: "Retrieves the details and status of a single report task.",
    method: "GET",
    path: "/ad_report_task/{report_task_id}",
    pathParams: ["report_task_id"],
  },
  {
    operationId: "bulkCreateNegativeKeyword",
    name: "bulk_create_negative_keyword",
    description: "Adds negative keywords in bulk to an ad group of a Cost Per Click campaign.",
    method: "POST",
    path: "/bulk_create_negative_keyword",
    body: true,
  },
  {
    operationId: "bulkUpdateNegativeKeyword",
    name: "bulk_update_negative_keyword",
    description: "Updates the statuses of existing negative keywords in bulk.",
    method: "POST",
    path: "/bulk_update_negative_keyword",
    body: true,
  },
  {
    operationId: "createItemPriceMarkdownPromotion",
    name: "create_item_price_markdown_promotion",
    description: "Creates an item price markdown promotion that discounts selected items.",
    method: "POST",
    path: "/item_price_markdown",
    body: true,
  },
  {
    operationId: "deleteItemPriceMarkdownPromotion",
    name: "delete_item_price_markdown_promotion",
    description: "Deletes an item price markdown promotion.",
    method: "DELETE",
    path: "/item_price_markdown/{promotion_id}",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "getItemPriceMarkdownPromotion",
    name: "get_item_price_markdown_promotion",
    description: "Retrieves an item price markdown promotion.",
    method: "GET",
    path: "/item_price_markdown/{promotion_id}",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "updateItemPriceMarkdownPromotion",
    name: "update_item_price_markdown_promotion",
    description: "Updates an item price markdown promotion with a complete replacement configuration.",
    method: "PUT",
    path: "/item_price_markdown/{promotion_id}",
    pathParams: ["promotion_id"],
    body: true,
  },
  {
    operationId: "createItemPromotion",
    name: "create_item_promotion",
    description: "Creates a threshold, volume pricing or coded coupon item promotion.",
    method: "POST",
    path: "/item_promotion",
    body: true,
  },
  {
    operationId: "deleteItemPromotion",
    name: "delete_item_promotion",
    description: "Deletes a threshold promotion.",
    method: "DELETE",
    path: "/item_promotion/{promotion_id}",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "getItemPromotion",
    name: "get_item_promotion",
    description: "Retrieves a threshold promotion.",
    method: "GET",
    path: "/item_promotion/{promotion_id}",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "updateItemPromotion",
    name: "update_item_promotion",
    description: "Updates a threshold promotion with a complete replacement configuration.",
    method: "PUT",
    path: "/item_promotion/{promotion_id}",
    pathParams: ["promotion_id"],
    body: true,
  },
  {
    operationId: "getNegativeKeywords",
    name: "get_negative_keywords",
    description: "Retrieves negative keywords for ad groups in Cost Per Click campaigns.",
    method: "GET",
    path: "/negative_keyword",
    query: ["ad_group_ids", "campaign_ids", "limit", "negative_keyword_status", "offset"],
  },
  {
    operationId: "createNegativeKeyword",
    name: "create_negative_keyword",
    description: "Adds a negative keyword to an existing ad group.",
    method: "POST",
    path: "/negative_keyword",
    body: true,
  },
  {
    operationId: "getNegativeKeyword",
    name: "get_negative_keyword",
    description: "Retrieves a single negative keyword by its ID.",
    method: "GET",
    path: "/negative_keyword/{negative_keyword_id}",
    pathParams: ["negative_keyword_id"],
  },
  {
    operationId: "updateNegativeKeyword",
    name: "update_negative_keyword",
    description: "Updates the status of an existing negative keyword.",
    method: "PUT",
    path: "/negative_keyword/{negative_keyword_id}",
    pathParams: ["negative_keyword_id"],
    body: true,
  },
  {
    operationId: "getPromotions",
    name: "get_promotions",
    description: "Lists a seller's currently available promotions on a marketplace.",
    method: "GET",
    path: "/promotion",
    query: ["limit", "marketplace_id", "offset", "promotion_status", "promotion_type", "q", "sort"],
    requiredQuery: ["marketplace_id"],
  },
  {
    operationId: "getListingSet",
    name: "get_listing_set",
    description: "Returns the listings associated with a promotion, paginated and sortable.",
    method: "GET",
    path: "/promotion/{promotion_id}/get_listing_set",
    pathParams: ["promotion_id"],
    query: ["limit", "offset", "q", "sort", "status"],
  },
  {
    operationId: "pausePromotion",
    name: "pause_promotion",
    description: "Pauses a running threshold promotion.",
    method: "POST",
    path: "/promotion/{promotion_id}/pause",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "resumePromotion",
    name: "resume_promotion",
    description: "Resumes a paused threshold promotion.",
    method: "POST",
    path: "/promotion/{promotion_id}/resume",
    pathParams: ["promotion_id"],
  },
  {
    operationId: "getPromotionReports",
    name: "get_promotion_reports",
    description: "Generates a report of running, paused and ended promotions for a marketplace.",
    method: "GET",
    path: "/promotion_report",
    query: ["limit", "marketplace_id", "offset", "promotion_status", "promotion_type", "q"],
    requiredQuery: ["marketplace_id"],
  },
  {
    operationId: "getPromotionSummaryReport",
    name: "get_promotion_summary_report",
    description:
      "Generates a summary report of campaign performance for all promotions on a marketplace.",
    method: "GET",
    path: "/promotion_summary_report",
    query: ["marketplace_id"],
    requiredQuery: ["marketplace_id"],
  },
];

function buildShape(definition: ToolDefinition): Record<string, z.ZodType<unknown>> {
  const shape: Record<string, z.ZodType<unknown>> = {};
  for (const key of definition.pathParams ?? []) {
    shape[key] = z.string().min(1).describe(`Path parameter ${key}.`) as z.ZodType<unknown>;
  }
  const required = definition.requiredQuery ?? [];
  for (const key of definition.query ?? []) {
    const field = z.string().min(1).describe(`Query parameter ${key}.`);
    shape[key] = (required.includes(key) ? field : field.optional()) as z.ZodType<unknown>;
  }
  if (definition.body) {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("JSON request body for the operation.") as z.ZodType<unknown>;
  }
  shape.marketplaceId = z.string().min(1).optional().describe(MARKETPLACE_HEADER) as z.ZodType<unknown>;
  shape.contentLanguage = z
    .string()
    .min(1)
    .optional()
    .describe(CONTENT_LANGUAGE_HEADER) as z.ZodType<unknown>;
  return shape;
}

function buildTool(definition: ToolDefinition, options: ClientOptions): McpTool {
  const inputSchema = z.object(buildShape(definition)).strict();
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema,
    handler: async (input: unknown) => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of definition.pathParams ?? []) {
        const value = parsed[key];
        if (typeof value !== "string") {
          throw new Error(`Missing required path parameter: ${key}`);
        }
        pathParams[key] = value;
      }
      const query: Record<string, string | undefined> = {};
      for (const key of definition.query ?? []) {
        const value = parsed[key];
        query[key] = typeof value === "string" ? value : undefined;
      }
      const body = parsed.body;
      const client = new EbayMarketingClient(options);
      return client.request(definition.method, definition.path, {
        pathParams,
        query,
        body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)),
        marketplaceId: typeof parsed.marketplaceId === "string" ? parsed.marketplaceId : undefined,
        contentLanguage:
          typeof parsed.contentLanguage === "string" ? parsed.contentLanguage : undefined,
        accept: definition.accept ?? "application/json",
      });
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => buildTool(definition, options));
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
