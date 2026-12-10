/**
 * Zero-dependency TypeScript SDK for the eBay Metadata API (v1.6.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface EbayError {
  category?: string;
  domain?: string;
  subdomain?: string;
  errorId?: number;
  message?: string;
  longMessage?: string;
  inputRefIds?: string[];
  outputRefIds?: string[];
  parameters?: ErrorParameter[];
}

export interface SalesTaxJurisdiction {
  salesTaxJurisdictionId?: string;
}

export interface SalesTaxJurisdictions {
  salesTaxJurisdictions?: SalesTaxJurisdiction[];
}

export interface AutomotivePartsCompatibilityPolicy {
  categoryId?: string;
  categoryTreeId?: string;
  compatibilityBasedOn?: string;
  compatibleVehicleTypes?: string[];
  maxNumberOfCompatibleVehicles?: number;
}

export interface AutomotivePartsCompatibilityPolicyResponse {
  automotivePartsCompatibilityPolicies?: AutomotivePartsCompatibilityPolicy[];
  warnings?: EbayError[];
}

export interface ExtendedProducerResponsibility {
  enabledForVariations?: boolean;
  name?: string;
  usage?: string;
}

export interface ExtendedProducerResponsibilityPolicy {
  categoryId?: string;
  categoryTreeId?: string;
  supportedAttributes?: ExtendedProducerResponsibility[];
}

export interface ExtendedProducerResponsibilityPolicyResponse {
  extendedProducerResponsibilities?: ExtendedProducerResponsibilityPolicy[];
  warnings?: EbayError[];
}

export interface HazardStatement {
  statementDescription?: string;
  statementId?: string;
}

export interface Pictogram {
  pictogramDescription?: string;
  pictogramId?: string;
  pictogramUrl?: string;
}

export interface SignalWord {
  signalWordDescription?: string;
  signalWordId?: string;
}

export interface HazardousMaterialDetailsResponse {
  pictograms?: Pictogram[];
  signalWords?: SignalWord[];
  statements?: HazardStatement[];
}

export interface ItemCondition {
  conditionDescription?: string;
  conditionId?: string;
  usage?: string;
}

export interface ItemConditionPolicy {
  categoryId?: string;
  categoryTreeId?: string;
  itemConditionRequired?: boolean;
  itemConditions?: ItemCondition[];
}

export interface ItemConditionPolicyResponse {
  itemConditionPolicies?: ItemConditionPolicy[];
  warnings?: EbayError[];
}

export interface ListingStructurePolicy {
  categoryId?: string;
  categoryTreeId?: string;
  variationsSupported?: boolean;
}

export interface ListingStructurePolicyResponse {
  listingStructurePolicies?: ListingStructurePolicy[];
  warnings?: EbayError[];
}

export interface NegotiatedPricePolicy {
  bestOfferAutoAcceptEnabled?: boolean;
  bestOfferAutoDeclineEnabled?: boolean;
  bestOfferCounterEnabled?: boolean;
  categoryId?: string;
  categoryTreeId?: string;
}

export interface NegotiatedPricePolicyResponse {
  negotiatedPricePolicies?: NegotiatedPricePolicy[];
  warnings?: EbayError[];
}

export interface TimeDuration {
  unit?: string;
  value?: number;
}

export interface ReturnPolicyDetails {
  policyDescriptionEnabled?: boolean;
  refundMethods?: string[];
  returnMethods?: string[];
  returnPeriods?: TimeDuration[];
  returnShippingCostPayers?: string[];
  returnsAcceptanceEnabled?: boolean;
}

export interface ReturnPolicy {
  categoryId?: string;
  categoryTreeId?: string;
  domestic?: ReturnPolicyDetails;
  international?: ReturnPolicyDetails;
  required?: boolean;
}

export interface ReturnPolicyResponse {
  returnPolicies?: ReturnPolicy[];
  warnings?: EbayError[];
}

export interface MarketplaceParams {
  filter?: string;
  marketplaceId?: string;
}

export interface CountryCodeParams {
  countryCode: string;
  marketplaceId?: string;
}

export interface MarketplaceIdParams {
  marketplaceId: string;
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
  { method: "GET", path: "/country/{countryCode}/sales_tax_jurisdiction", operationId: "getSalesTaxJurisdictions" },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies",
    operationId: "getAutomotivePartsCompatibilityPolicies",
  },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_extended_producer_responsibility_policies",
    operationId: "getExtendedProducerResponsibilityPolicies",
  },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_hazardous_materials_labels",
    operationId: "getHazardousMaterialsLabels",
  },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_item_condition_policies",
    operationId: "getItemConditionPolicies",
  },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_listing_structure_policies",
    operationId: "getListingStructurePolicies",
  },
  {
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_negotiated_price_policies",
    operationId: "getNegotiatedPricePolicies",
  },
  { method: "GET", path: "/marketplace/{marketplace_id}/get_return_policies", operationId: "getReturnPolicies" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/metadata/v1";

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

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  marketplaceId?: string;
}

export class EbayMetadataClient {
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

  private async request<T>(method: string, path: string, extras: RequestExtras = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, extras.pathParams ?? {}, extras.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (extras.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(extras.marketplaceId));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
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

  /** GET /country/{countryCode}/sales_tax_jurisdiction — sales tax jurisdictions for a country. */
  getSalesTaxJurisdictions(params: CountryCodeParams): Promise<SalesTaxJurisdictions> {
    if (!params.countryCode) {
      throw new Error("countryCode is required");
    }
    return this.request<SalesTaxJurisdictions>("GET", "/country/{countryCode}/sales_tax_jurisdiction", {
      pathParams: { countryCode: params.countryCode },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies */
  getAutomotivePartsCompatibilityPolicies(
    params: MarketplaceIdParams & MarketplaceParams
  ): Promise<AutomotivePartsCompatibilityPolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<AutomotivePartsCompatibilityPolicyResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        query: { filter: params.filter },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_extended_producer_responsibility_policies */
  getExtendedProducerResponsibilityPolicies(
    params: MarketplaceIdParams & MarketplaceParams
  ): Promise<ExtendedProducerResponsibilityPolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<ExtendedProducerResponsibilityPolicyResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_extended_producer_responsibility_policies",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        query: { filter: params.filter },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_hazardous_materials_labels */
  getHazardousMaterialsLabels(params: MarketplaceIdParams): Promise<HazardousMaterialDetailsResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<HazardousMaterialDetailsResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_hazardous_materials_labels",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_item_condition_policies */
  getItemConditionPolicies(
    params: MarketplaceIdParams & MarketplaceParams
  ): Promise<ItemConditionPolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<ItemConditionPolicyResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_item_condition_policies",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        query: { filter: params.filter },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_listing_structure_policies */
  getListingStructurePolicies(
    params: MarketplaceIdParams & MarketplaceParams
  ): Promise<ListingStructurePolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<ListingStructurePolicyResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_listing_structure_policies",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        query: { filter: params.filter },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_negotiated_price_policies */
  getNegotiatedPricePolicies(
    params: MarketplaceIdParams & MarketplaceParams
  ): Promise<NegotiatedPricePolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<NegotiatedPricePolicyResponse>(
      "GET",
      "/marketplace/{marketplace_id}/get_negotiated_price_policies",
      {
        pathParams: { marketplace_id: params.marketplaceId },
        query: { filter: params.filter },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** GET /marketplace/{marketplace_id}/get_return_policies */
  getReturnPolicies(params: MarketplaceIdParams & MarketplaceParams): Promise<ReturnPolicyResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<ReturnPolicyResponse>("GET", "/marketplace/{marketplace_id}/get_return_policies", {
      pathParams: { marketplace_id: params.marketplaceId },
      query: { filter: params.filter },
      marketplaceId: params.marketplaceId,
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayMetadataClient {
  return new EbayMetadataClient(options);
}
