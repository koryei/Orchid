/**
 * Zero-dependency TypeScript SDK for the eBay Sell Analytics API (v1.2.0).
 * Built only on Web Standards: fetch, URL, Headers and AbortController.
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

export interface ApiErrorPayload {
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

export interface BenchmarkMetadata {
  average?: string;
}

export interface MetricBenchmark {
  adjustment?: string;
  basis?: string;
  metadata?: BenchmarkMetadata;
  rating?: string;
}

export interface Distribution {
  name?: string;
  value?: string;
}

export interface MetricDistribution {
  basis?: string;
  data?: Distribution[];
}

export interface Metric {
  benchmark?: MetricBenchmark;
  distributions?: MetricDistribution[];
  metricKey?: string;
  value?: string;
}

export interface Dimension {
  dimensionKey?: string;
  name?: string;
  value?: string;
}

export interface DimensionMetric {
  dimension?: Dimension;
  metrics?: Metric[];
}

export interface EvaluationCycle {
  endDate?: string;
  evaluationDate?: string;
  evaluationType?: string;
  startDate?: string;
}

export interface GetCustomerServiceMetricResponse {
  dimensionMetrics?: DimensionMetric[];
  evaluationCycle?: EvaluationCycle;
  marketplaceId?: string;
}

export interface Cycle {
  cycleType?: string;
  evaluationDate?: string;
  evaluationMonth?: string;
}

export interface StandardsProfile {
  cycle?: Cycle;
  defaultProgram?: boolean;
  evaluationReason?: string;
  metrics?: Metric[];
  program?: string;
  standardsLevel?: string;
}

export interface FindSellerStandardsProfilesResponse {
  standardsProfiles?: StandardsProfile[];
}

export interface Definition {
  dataType?: string;
  key?: string;
  localizedName?: string;
}

export interface Header {
  dimensionKeys?: Definition[];
  metrics?: Definition[];
}

export interface Value {
  applicable?: boolean;
  value?: unknown;
}

export interface MetadataHeader {
  key?: string;
  metadataKeys?: Definition[];
}

export interface MetadataRecord {
  metadataValues?: Value[];
  value?: Value;
}

export interface Metadata {
  metadataHeader?: MetadataHeader;
  metadataRecords?: MetadataRecord[];
}

export interface ReportRecord {
  dimensionValues?: Value[];
  metricValues?: Value[];
}

export interface Report {
  dimensionMetadata?: Metadata[];
  endDate?: string;
  header?: Header;
  lastUpdatedDate?: string;
  records?: ReportRecord[];
  startDate?: string;
  warnings?: ApiErrorPayload[];
}

export interface GetCustomerServiceMetricParams {
  customerServiceMetricType: string;
  evaluationType: string;
  evaluationMarketplaceId: string;
  marketplaceId?: string;
}

export interface StandardsProfileParams {
  program: string;
  cycle: string;
  marketplaceId?: string;
}

export interface TrafficReportParams {
  dimension?: string;
  filter?: string;
  metric?: string;
  sort?: string;
  marketplaceId?: string;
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
  {
    method: "GET",
    path: "/customer_service_metric/{customer_service_metric_type}/{evaluation_type}",
    operationId: "getCustomerServiceMetric",
  },
  { method: "GET", path: "/seller_standards_profile", operationId: "findSellerStandardsProfiles" },
  {
    method: "GET",
    path: "/seller_standards_profile/{program}/{cycle}",
    operationId: "getSellerStandardsProfile",
  },
  { method: "GET", path: "/traffic_report", operationId: "getTrafficReport" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/analytics/v1";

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  marketplaceId?: string;
}

export class EbaySellAnalyticsClient {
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
        let parsed: unknown;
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
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /**
   * GET /customer_service_metric/{customer_service_metric_type}/{evaluation_type}
   * Retrieves the seller's customer service metric rating and peer benchmark data.
   */
  getCustomerServiceMetric(
    params: GetCustomerServiceMetricParams
  ): Promise<GetCustomerServiceMetricResponse> {
    if (!params.customerServiceMetricType) {
      throw new Error("customerServiceMetricType is required");
    }
    if (!params.evaluationType) {
      throw new Error("evaluationType is required");
    }
    if (!params.evaluationMarketplaceId) {
      throw new Error("evaluationMarketplaceId is required");
    }
    return this.request<GetCustomerServiceMetricResponse>(
      "GET",
      "/customer_service_metric/{customer_service_metric_type}/{evaluation_type}",
      {
        pathParams: {
          customer_service_metric_type: params.customerServiceMetricType,
          evaluation_type: params.evaluationType,
        },
        query: { evaluation_marketplace_id: params.evaluationMarketplaceId },
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /**
   * GET /seller_standards_profile
   * Retrieves all seller standards profiles for the seller.
   */
  findSellerStandardsProfiles(marketplaceId?: string): Promise<FindSellerStandardsProfilesResponse> {
    return this.request<FindSellerStandardsProfilesResponse>("GET", "/seller_standards_profile", {
      marketplaceId,
    });
  }

  /**
   * GET /seller_standards_profile/{program}/{cycle}
   * Retrieves one seller standards profile for a program and cycle.
   */
  getSellerStandardsProfile(params: StandardsProfileParams): Promise<StandardsProfile> {
    if (!params.program) {
      throw new Error("program is required");
    }
    if (!params.cycle) {
      throw new Error("cycle is required");
    }
    return this.request<StandardsProfile>("GET", "/seller_standards_profile/{program}/{cycle}", {
      pathParams: { program: params.program, cycle: params.cycle },
      marketplaceId: params.marketplaceId,
    });
  }

  /**
   * GET /traffic_report
   * Retrieves a traffic report detailing how buyers engage with the seller's listings.
   */
  getTrafficReport(params: TrafficReportParams = {}): Promise<Report> {
    return this.request<Report>("GET", "/traffic_report", {
      query: {
        dimension: params.dimension,
        filter: params.filter,
        metric: params.metric,
        sort: params.sort,
      },
      marketplaceId: params.marketplaceId,
    });
  }
}

export function createClient(options: ClientOptions = {}): EbaySellAnalyticsClient {
  return new EbaySellAnalyticsClient(options);
}
