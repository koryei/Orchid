/**
 * Zero-dependency TypeScript SDK for the VTEX Reviews and Ratings API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ProductRating {
  average?: number;
  totalCount?: number;
}

export interface Review {
  approved?: boolean;
  id?: string;
  locale?: string | null;
  location?: string | null;
  pastReviews?: string | null;
  productId?: string;
  rating?: number;
  reviewDateTime?: string;
  reviewerName?: string;
  searchDate?: string;
  shopperId?: string;
  sku?: string | null;
  text?: string;
  title?: string;
  verifiedPurchaser?: boolean;
}

export interface ReviewRange {
  from?: number;
  to?: number;
  total?: number;
}

export interface ReviewList {
  data?: Review[];
  range?: ReviewRange;
}

export interface SaveReviewRequest {
  productId: string;
  rating: number;
  title: string;
  text: string;
  reviewerName: string;
}

export interface SaveMultipleReviewsRequest {
  productId: string;
  rating: number;
  title: string;
  text: string;
  reviewerName: string;
  approved: boolean;
  verifiedPurchaser: boolean;
  id?: string;
}

export interface EditReviewRequest {
  productId: string;
  rating: number;
  title: string;
  text: string;
  reviewerName: string;
  locale?: string | null;
  shopperId?: string;
  verifiedPurchaser?: boolean;
}

export interface ListReviewsParams {
  search_term: string;
  from: string;
  to: string;
  order_by: string;
  status: boolean;
  product_id: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accountName?: string;
  appKey?: string;
  appToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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
  { method: "GET", path: "/rating/{productId}", operationId: "GetProductRating" },
  { method: "POST", path: "/review", operationId: "SaveReview" },
  { method: "DELETE", path: "/review/{reviewId}", operationId: "DeleteReview" },
  { method: "GET", path: "/review/{reviewId}", operationId: "GetReviewbyReviewId" },
  { method: "PATCH", path: "/review/{reviewId}", operationId: "EditReview" },
  { method: "DELETE", path: "/reviews", operationId: "DeleteMultipleReviews" },
  { method: "GET", path: "/reviews", operationId: "GetalistofReviews" },
  { method: "POST", path: "/reviews", operationId: "SaveMultipleReviews" },
];

const DEFAULT_ACCOUNT = "accountName";
const API_PATH = "/reviews-and-ratings/api";

function resolveBaseUrl(options: ClientOptions): string {
  if (options.baseUrl) return options.baseUrl;
  const account = options.accountName ?? DEFAULT_ACCOUNT;
  return `https://${account}.myvtex.com${API_PATH}`;
}

function baseOrigin(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(path: string, params: Record<string, string>): string {
  let out = path;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (out.includes("{")) {
    throw new Error(`Unresolved path parameter in ${path}`);
  }
  return out;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = baseOrigin(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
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

export class ReviewsAndRatingsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = resolveBaseUrl(options);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.appKey) headers["X-VTEX-API-AppKey"] = options.appKey;
    if (options.appToken) headers["X-VTEX-API-AppToken"] = options.appToken;
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined> = {},
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Get Product Rating (GET /rating/{productId}). */
  async getProductRating(productId: string): Promise<ProductRating> {
    if (!productId) throw new Error("productId is required");
    return this.request<ProductRating>("GET", fillPath("/rating/{productId}", { productId }));
  }

  /** Create a Review (POST /review). */
  async saveReview(input: SaveReviewRequest): Promise<Review> {
    return this.request<Review>("POST", "/review", {}, input);
  }

  /** Delete Review (DELETE /review/{reviewId}). */
  async deleteReview(reviewId: string): Promise<boolean> {
    if (!reviewId) throw new Error("reviewId is required");
    return this.request<boolean>("DELETE", fillPath("/review/{reviewId}", { reviewId }));
  }

  /** Get Review by Review ID (GET /review/{reviewId}). */
  async getReviewById(reviewId: string): Promise<Review> {
    if (!reviewId) throw new Error("reviewId is required");
    return this.request<Review>("GET", fillPath("/review/{reviewId}", { reviewId }));
  }

  /** Update a Review (PATCH /review/{reviewId}). */
  async editReview(reviewId: string, input: EditReviewRequest): Promise<Review> {
    if (!reviewId) throw new Error("reviewId is required");
    return this.request<Review>(
      "PATCH",
      fillPath("/review/{reviewId}", { reviewId }),
      {},
      input
    );
  }

  /** Delete Multiple Reviews (DELETE /reviews). */
  async deleteMultipleReviews(reviewIds: string[]): Promise<boolean> {
    return this.request<boolean>("DELETE", "/reviews", {}, reviewIds);
  }

  /** Get a list of Reviews (GET /reviews). */
  async listReviews(params: ListReviewsParams): Promise<ReviewList> {
    return this.request<ReviewList>("GET", "/reviews", {
      search_term: params.search_term,
      from: params.from,
      to: params.to,
      order_by: params.order_by,
      status: String(params.status),
      product_id: params.product_id,
    });
  }

  /** Create Multiple Reviews (POST /reviews). */
  async saveMultipleReviews(input: SaveMultipleReviewsRequest[]): Promise<string[]> {
    return this.request<string[]>("POST", "/reviews", {}, input);
  }
}

export function createClient(options: ClientOptions = {}): ReviewsAndRatingsClient {
  return new ReviewsAndRatingsClient(options);
}
