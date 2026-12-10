/**
 * Zero-dependency TypeScript SDK for the eBay Sell Compliance API
 * (`apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/listing_violation", operationId: "getListingViolations" },
  { method: "GET", path: "/listing_violation_summary", operationId: "getListingViolationsSummary" },
  { method: "POST", path: "/suppress_listing_violation", operationId: "suppressViolation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A name/value pair used by violation details and variation aspects. */
export interface NameValueList {
  readonly name?: string;
  readonly value?: string;
}

/** Suggested aspect name with one or more recommended values. */
export interface AspectRecommendations {
  readonly localizedAspectName?: string;
  readonly suggestedValues?: readonly string[];
}

/** An eBay catalog product suggestion (ePID). */
export interface ProductRecommendation {
  readonly epid?: string;
}

/** Corrective suggestions attached to a listing violation. */
export interface CorrectiveRecommendations {
  readonly aspectRecommendations?: readonly AspectRecommendations[];
  readonly productRecommendation?: ProductRecommendation;
}

/** Variation-level details for a violation inside a multi-variation listing. */
export interface VariationDetails {
  readonly sku?: string;
  readonly variationAspects?: readonly NameValueList[];
}

/** A single listing violation detail. */
export interface ComplianceDetail {
  readonly complianceState?: string;
  readonly correctiveRecommendations?: CorrectiveRecommendations;
  readonly message?: string;
  readonly reasonCode?: string;
  readonly variation?: VariationDetails;
  readonly violationData?: readonly NameValueList[];
}

/** Violations grouped by eBay listing. */
export interface ComplianceViolation {
  readonly complianceType?: string;
  readonly listingId?: string;
  readonly offerId?: string;
  readonly sku?: string;
  readonly violations?: readonly ComplianceDetail[];
}

/** Base response type of `GET /listing_violation`. */
export interface PagedComplianceViolationCollection {
  readonly href?: string;
  readonly limit?: number;
  readonly listingViolations?: readonly ComplianceViolation[];
  readonly next?: string;
  readonly offset?: number;
  readonly prev?: string;
  readonly total?: number;
}

/** Per marketplace/compliance-type violation count. */
export interface ComplianceSummaryInfo {
  readonly complianceType?: string;
  readonly listingCount?: number;
  readonly marketplaceId?: string;
}

/** Base response type of `GET /listing_violation_summary`. */
export interface ComplianceSummary {
  readonly violationSummaries?: readonly ComplianceSummaryInfo[];
}

/** Request body of `POST /suppress_listing_violation`. */
export interface SuppressViolationRequest {
  readonly complianceType?: string;
  readonly listingId?: string;
}

/** Parameters accepted by {@link OrchidClient.getListingViolations}. */
export interface ListingViolationsParams {
  /** Required marketplace header value, e.g. `EBAY_US`. */
  marketplaceId: string;
  /** One compliance type per call, e.g. `PRODUCT_ADOPTION`. */
  complianceType?: string;
  /** Zero-based index of the first violation to return. */
  offset?: string;
  /** Comma separated listing (item) identifiers. */
  listingId?: string;
  /** Page size (default 100, maximum 200). */
  limit?: string;
  /** Filter expression, e.g. `complianceState:{OUT_OF_COMPLIANCE}`. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.getListingViolationsSummary}. */
export interface ListingViolationsSummaryParams {
  /** Optional marketplace header value, e.g. `EBAY_GB`. */
  marketplaceId?: string;
  /** One or more comma separated compliance types. */
  complianceType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/compliance/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the eBay Sell Compliance API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_TOKEN });
 * const page = await client.getListingViolations({ marketplaceId: "EBAY_US", complianceType: "HTTPS" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /listing_violation` — listing violations grouped by listing ID. */
  async getListingViolations(
    params: ListingViolationsParams,
    options: RequestOptions = {}
  ): Promise<PagedComplianceViolationCollection> {
    return this.request<PagedComplianceViolationCollection>(
      "GET",
      "/listing_violation",
      {
        compliance_type: params.complianceType,
        offset: params.offset,
        listing_id: params.listingId,
        limit: params.limit,
        filter: params.filter,
      },
      options,
      { "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId }
    );
  }

  /** `GET /listing_violation_summary` — violation counts per marketplace and type. */
  async getListingViolationsSummary(
    params: ListingViolationsSummaryParams = {},
    options: RequestOptions = {}
  ): Promise<ComplianceSummary> {
    const extra: Record<string, string> = {};
    if (params.marketplaceId !== undefined) {
      extra["X-EBAY-C-MARKETPLACE-ID"] = params.marketplaceId;
    }
    return this.request<ComplianceSummary>(
      "GET",
      "/listing_violation_summary",
      { compliance_type: params.complianceType },
      options,
      extra
    );
  }

  /** `POST /suppress_listing_violation` — suppress an AT_RISK listing violation. */
  async suppressViolation(
    body: SuppressViolationRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", "/suppress_listing_violation", {}, options, {}, body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
