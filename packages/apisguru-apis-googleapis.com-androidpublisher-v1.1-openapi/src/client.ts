/**
 * Zero-dependency TypeScript SDK for the Google Play Developer API
 * (`apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi`).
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
  {
    method: "GET",
    path: "/{packageName}/inapp/{productId}/purchases/{token}",
    operationId: "androidpublisher.inapppurchases.get",
  },
  {
    method: "GET",
    path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
    operationId: "androidpublisher.purchases.get",
  },
  {
    method: "POST",
    path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
    operationId: "androidpublisher.purchases.cancel",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of a user's in-app product purchase. */
export interface InappPurchase {
  readonly consumptionState?: number;
  readonly developerPayload?: string;
  readonly kind?: string;
  readonly orderId?: string;
  readonly purchaseState?: number;
  readonly purchaseTime?: string;
  readonly purchaseType?: number;
}

/** Status of a user's subscription purchase. */
export interface SubscriptionPurchase {
  readonly autoRenewing?: boolean;
  readonly initiationTimestampMsec?: string;
  readonly kind?: string;
  readonly validUntilTimestampMsec?: string;
}

/** Common Google API query parameters shared by every operation. */
export interface GoogleQueryParams {
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** Path parameters for `GET /{packageName}/inapp/{productId}/purchases/{token}`. */
export interface InappPurchaseParams extends GoogleQueryParams {
  packageName: string;
  productId: string;
  token: string;
}

/** Path parameters for the subscription purchase operations. */
export interface SubscriptionPurchaseParams extends GoogleQueryParams {
  packageName: string;
  subscriptionId: string;
  token: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/androidpublisher/v1.1/applications";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

function toQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    alt: params.alt,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    userIp: params.userIp,
  };
}

/**
 * Typed client for the Google Play Developer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const purchase = await client.getInappPurchase({
 *   packageName: "com.example.app",
 *   productId: "sku1",
 *   token: "purchase-token",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /** `GET /{packageName}/inapp/{productId}/purchases/{token}` */
  async getInappPurchase(
    params: InappPurchaseParams,
    options: RequestOptions = {}
  ): Promise<InappPurchase> {
    const path =
      `/${encodeSegment(params.packageName, "packageName")}` +
      `/inapp/${encodeSegment(params.productId, "productId")}` +
      `/purchases/${encodeSegment(params.token, "token")}`;
    return this.request<InappPurchase>("GET", path, this.withKey(toQuery(params)), options);
  }

  /** `GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}` */
  async getSubscriptionPurchase(
    params: SubscriptionPurchaseParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionPurchase> {
    return this.request<SubscriptionPurchase>(
      "GET",
      this.subscriptionPath(params),
      this.withKey(toQuery(params)),
      options
    );
  }

  /** `POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel` */
  async cancelSubscriptionPurchase(
    params: SubscriptionPurchaseParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.subscriptionPath(params)}/cancel`,
      this.withKey(toQuery(params)),
      options
    );
  }

  private subscriptionPath(params: SubscriptionPurchaseParams): string {
    return (
      `/${encodeSegment(params.packageName, "packageName")}` +
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/purchases/${encodeSegment(params.token, "token")}`
    );
  }

  private withKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (query.key === undefined && this.apiKey !== undefined) {
      return { ...query, key: this.apiKey };
    }
    return query;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
