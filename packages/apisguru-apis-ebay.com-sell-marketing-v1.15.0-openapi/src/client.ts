/**
 * Zero-dependency TypeScript SDK for the eBay Marketing API (v1.15.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Amount {
  currency?: string;
  value?: string;
}

export interface Budget {
  amount?: Amount;
}

export interface Campaign {
  campaignId?: string;
  campaignName?: string;
  campaignStatus?: string;
  startDate?: string;
  endDate?: string;
  marketplaceId?: string;
  budget?: Budget;
}

export interface Campaigns {
  campaigns?: Campaign[];
}

export interface Ad {
  adId?: string;
  adGroupId?: string;
  adStatus?: string;
  bidPercentage?: string;
  inventoryReferenceId?: string;
  inventoryReferenceType?: string;
  listingId?: string;
}

export interface Ads {
  ads?: Ad[];
}

export interface AdGroup {
  adGroupId?: string;
  adGroupStatus?: string;
  defaultBid?: Amount;
  name?: string;
}

export interface Keyword {
  adGroupId?: string;
  bid?: Amount;
  keywordId?: string;
  keywordStatus?: string;
  keywordText?: string;
  matchType?: string;
}

export interface NegativeKeyword {
  adGroupId?: string;
  campaignId?: string;
  negativeKeywordId?: string;
  negativeKeywordMatchType?: string;
  negativeKeywordStatus?: string;
  negativeKeywordText?: string;
}

export interface ReportMetadata {
  maxNumberOfDimensionsToRequest?: number;
  maxNumberOfMetricsToRequest?: number;
  reportType?: string;
}

export interface ReportMetadatas {
  reportMetadata?: ReportMetadata[];
}

export interface ReportTask {
  campaignIds?: string[];
  dateFrom?: string;
  dateTo?: string;
  reportFormat?: string;
  reportHref?: string;
  reportId?: string;
  reportTaskId?: string;
  reportTaskStatus?: string;
  reportType?: string;
}

export interface Page {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
}

export interface CampaignPagedCollection extends Page {
  campaigns?: Campaign[];
}

export interface AdPagedCollection extends Page {
  ads?: Ad[];
}

export interface AdGroupPagedCollection extends Page {
  adGroups?: AdGroup[];
}

export interface KeywordPagedCollection extends Page {
  keywords?: Keyword[];
}

export interface NegativeKeywordPagedCollection extends Page {
  negativeKeywords?: NegativeKeyword[];
}

export interface ReportTaskPagedCollection extends Page {
  reportTasks?: ReportTask[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: JsonValue;
  marketplaceId?: string;
  contentLanguage?: string;
  accept?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/ad_campaign", operationId: "getCampaigns" },
  { method: "POST", path: "/ad_campaign", operationId: "createCampaign" },
  { method: "GET", path: "/ad_campaign/find_campaign_by_ad_reference", operationId: "findCampaignByAdReference" },
  { method: "GET", path: "/ad_campaign/get_campaign_by_name", operationId: "getCampaignByName" },
  { method: "DELETE", path: "/ad_campaign/{campaign_id}", operationId: "deleteCampaign" },
  { method: "GET", path: "/ad_campaign/{campaign_id}", operationId: "getCampaign" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/ad", operationId: "getAds" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/ad", operationId: "createAdByListingId" },
  { method: "DELETE", path: "/ad_campaign/{campaign_id}/ad/{ad_id}", operationId: "deleteAd" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/ad/{ad_id}", operationId: "getAd" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/ad/{ad_id}/update_bid", operationId: "updateBid" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/ad_group", operationId: "getAdGroups" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/ad_group", operationId: "createAdGroup" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}", operationId: "getAdGroup" },
  { method: "PUT", path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}", operationId: "updateAdGroup" },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}/suggest_bids",
    operationId: "suggestBids",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/ad_group/{ad_group_id}/suggest_keywords",
    operationId: "suggestKeywords",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_create_ads_by_inventory_reference",
    operationId: "bulkCreateAdsByInventoryReference",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_create_ads_by_listing_id",
    operationId: "bulkCreateAdsByListingId",
  },
  { method: "POST", path: "/ad_campaign/{campaign_id}/bulk_create_keyword", operationId: "bulkCreateKeyword" },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_delete_ads_by_inventory_reference",
    operationId: "bulkDeleteAdsByInventoryReference",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_delete_ads_by_listing_id",
    operationId: "bulkDeleteAdsByListingId",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_bid_by_inventory_reference",
    operationId: "bulkUpdateAdsBidByInventoryReference",
  },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_bid_by_listing_id",
    operationId: "bulkUpdateAdsBidByListingId",
  },
  { method: "POST", path: "/ad_campaign/{campaign_id}/bulk_update_ads_status", operationId: "bulkUpdateAdsStatus" },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/bulk_update_ads_status_by_listing_id",
    operationId: "bulkUpdateAdsStatusByListingId",
  },
  { method: "POST", path: "/ad_campaign/{campaign_id}/bulk_update_keyword", operationId: "bulkUpdateKeyword" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/clone", operationId: "cloneCampaign" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/create_ads_by_inventory_reference", operationId: "createAdsByInventoryReference" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/delete_ads_by_inventory_reference", operationId: "deleteAdsByInventoryReference" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/end", operationId: "endCampaign" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/get_ads_by_inventory_reference", operationId: "getAdsByInventoryReference" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/keyword", operationId: "getKeywords" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/keyword", operationId: "createKeyword" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/keyword/{keyword_id}", operationId: "getKeyword" },
  { method: "PUT", path: "/ad_campaign/{campaign_id}/keyword/{keyword_id}", operationId: "updateKeyword" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/pause", operationId: "pauseCampaign" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/resume", operationId: "resumeCampaign" },
  { method: "GET", path: "/ad_campaign/{campaign_id}/suggest_items", operationId: "suggestItems" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/update_ad_rate_strategy", operationId: "updateAdRateStrategy" },
  { method: "POST", path: "/ad_campaign/{campaign_id}/update_campaign_budget", operationId: "updateCampaignBudget" },
  {
    method: "POST",
    path: "/ad_campaign/{campaign_id}/update_campaign_identification",
    operationId: "updateCampaignIdentification",
  },
  { method: "GET", path: "/ad_report/{report_id}", operationId: "getReport" },
  { method: "GET", path: "/ad_report_metadata", operationId: "getReportMetadata" },
  { method: "GET", path: "/ad_report_metadata/{report_type}", operationId: "getReportMetadataForReportType" },
  { method: "GET", path: "/ad_report_task", operationId: "getReportTasks" },
  { method: "POST", path: "/ad_report_task", operationId: "createReportTask" },
  { method: "DELETE", path: "/ad_report_task/{report_task_id}", operationId: "deleteReportTask" },
  { method: "GET", path: "/ad_report_task/{report_task_id}", operationId: "getReportTask" },
  { method: "POST", path: "/bulk_create_negative_keyword", operationId: "bulkCreateNegativeKeyword" },
  { method: "POST", path: "/bulk_update_negative_keyword", operationId: "bulkUpdateNegativeKeyword" },
  { method: "POST", path: "/item_price_markdown", operationId: "createItemPriceMarkdownPromotion" },
  { method: "DELETE", path: "/item_price_markdown/{promotion_id}", operationId: "deleteItemPriceMarkdownPromotion" },
  { method: "GET", path: "/item_price_markdown/{promotion_id}", operationId: "getItemPriceMarkdownPromotion" },
  { method: "PUT", path: "/item_price_markdown/{promotion_id}", operationId: "updateItemPriceMarkdownPromotion" },
  { method: "POST", path: "/item_promotion", operationId: "createItemPromotion" },
  { method: "DELETE", path: "/item_promotion/{promotion_id}", operationId: "deleteItemPromotion" },
  { method: "GET", path: "/item_promotion/{promotion_id}", operationId: "getItemPromotion" },
  { method: "PUT", path: "/item_promotion/{promotion_id}", operationId: "updateItemPromotion" },
  { method: "GET", path: "/negative_keyword", operationId: "getNegativeKeywords" },
  { method: "POST", path: "/negative_keyword", operationId: "createNegativeKeyword" },
  { method: "GET", path: "/negative_keyword/{negative_keyword_id}", operationId: "getNegativeKeyword" },
  { method: "PUT", path: "/negative_keyword/{negative_keyword_id}", operationId: "updateNegativeKeyword" },
  { method: "GET", path: "/promotion", operationId: "getPromotions" },
  { method: "GET", path: "/promotion/{promotion_id}/get_listing_set", operationId: "getListingSet" },
  { method: "POST", path: "/promotion/{promotion_id}/pause", operationId: "pausePromotion" },
  { method: "POST", path: "/promotion/{promotion_id}/resume", operationId: "resumePromotion" },
  { method: "GET", path: "/promotion_report", operationId: "getPromotionReports" },
  { method: "GET", path: "/promotion_summary_report", operationId: "getPromotionSummaryReport" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/marketing/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /%2e/i.test(raw) ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EbayMarketingClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  async request<T = JsonObject>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.pathParams ?? {}, options.query ?? {});
    const hasBody = options.body !== undefined;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", options.accept ?? "application/json");
      if (hasBody) {
        headers.set("Content-Type", "application/json");
      }
      if (options.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(options.marketplaceId));
      }
      if (options.contentLanguage) {
        headers.set("Content-Language", sanitizeHeaderValue(options.contentLanguage));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (hasBody) {
        init.body = JSON.stringify(options.body);
      }
      try {
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              return text as unknown as T;
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }
}

export function createClient(options: ClientOptions = {}): EbayMarketingClient {
  return new EbayMarketingClient(options);
}
