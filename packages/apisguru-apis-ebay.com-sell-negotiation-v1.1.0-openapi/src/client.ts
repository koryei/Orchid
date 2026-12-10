/**
 * Zero-dependency TypeScript SDK for the eBay Negotiation API (v1.1.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Amount {
  currency?: string;
  value?: string;
}

export interface TimeDuration {
  unit?: string;
  value?: number;
}

export interface OfferedItem {
  discountPercentage?: string;
  listingId?: string;
  price?: Amount;
  quantity?: number;
}

export interface CreateOffersRequest {
  allowCounterOffer?: boolean;
  message?: string;
  offerDuration?: TimeDuration;
  offeredItems?: OfferedItem[];
}

export interface EligibleItem {
  listingId?: string;
}

export interface PagedEligibleItemCollection {
  eligibleItems?: EligibleItem[];
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
}

export interface User {
  maskedUsername?: string;
}

export interface Offer {
  allowCounterOffer?: boolean;
  buyer?: User;
  creationDate?: string;
  initiatedBy?: string;
  lastModifiedDate?: string;
  message?: string;
  offerDuration?: TimeDuration;
  offerId?: string;
  offerStatus?: string;
  offerType?: string;
  offeredItems?: OfferedItem[];
  revision?: string;
}

export interface SendOfferToInterestedBuyersCollectionResponse {
  offers?: Offer[];
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface ApiErrorPayload {
  category?: string;
  domain?: string;
  errorId?: number;
  inputRefIds?: string[];
  longMessage?: string;
  message?: string;
  outputRefIds?: string[];
  parameters?: ErrorParameter[];
  subdomain?: string;
}

export interface FindEligibleItemsParams {
  limit?: string;
  offset?: string;
  marketplaceId: string;
}

export interface SendOfferToInterestedBuyersParams {
  marketplaceId: string;
  body?: CreateOffersRequest;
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
  { method: "GET", path: "/find_eligible_items", operationId: "findEligibleItems" },
  { method: "POST", path: "/send_offer_to_interested_buyers", operationId: "sendOfferToInterestedBuyers" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/negotiation/v1";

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
  body?: unknown;
}

export class EbayNegotiationClient {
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
    const payload = extras.body === undefined ? undefined : JSON.stringify(extras.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (extras.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(extras.marketplaceId));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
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
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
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

  /** GET /find_eligible_items — listings that have buyers interested in a seller-initiated offer. */
  findEligibleItems(params: FindEligibleItemsParams): Promise<PagedEligibleItemCollection> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<PagedEligibleItemCollection>("GET", "/find_eligible_items", {
      query: { limit: params.limit, offset: params.offset },
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /send_offer_to_interested_buyers — sends discount offers to interested buyers. */
  sendOfferToInterestedBuyers(
    params: SendOfferToInterestedBuyersParams
  ): Promise<SendOfferToInterestedBuyersCollectionResponse> {
    if (!params.marketplaceId) {
      throw new Error("marketplaceId is required");
    }
    return this.request<SendOfferToInterestedBuyersCollectionResponse>(
      "POST",
      "/send_offer_to_interested_buyers",
      { marketplaceId: params.marketplaceId, body: params.body }
    );
  }
}

export function createClient(options: ClientOptions = {}): EbayNegotiationClient {
  return new EbayNegotiationClient(options);
}
