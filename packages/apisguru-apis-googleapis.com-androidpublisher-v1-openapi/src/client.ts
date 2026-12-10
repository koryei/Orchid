/**
 * Zero-dependency TypeScript SDK for the Google Play Developer API
 * (`androidpublisher` v1) generated from
 * `apisguru-apis-googleapis.com-androidpublisher-v1-openapi`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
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

/** A user's subscription purchase status (`SubscriptionPurchase` resource). */
export interface SubscriptionPurchase {
  /** Whether the subscription renews automatically at its expiry time. */
  readonly autoRenewing?: boolean;
  /** Time the subscription was granted, in milliseconds since the Epoch. */
  readonly initiationTimestampMsec?: string;
  /** Resource kind marker, e.g. `androidpublisher#subscriptionPurchase`. */
  readonly kind?: string;
  /** Time the subscription expires, in milliseconds since the Epoch. */
  readonly validUntilTimestampMsec?: string;
}

/** Path parameters shared by every operation of this API. */
export interface PurchasePathParams {
  /** Package name of the application, e.g. `com.some.thing`. */
  packageName: string;
  /** Purchased subscription id, e.g. `monthly001`. */
  subscriptionId: string;
  /** Token delivered to the user's device at purchase time. */
  token: string;
}

/** Google common query parameters accepted by every operation. */
export interface CommonQueryParams {
  /** Data format for the response (only `json` is supported). */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string identifying the user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated; use `quotaUser` instead. */
  userIp?: string;
}

/** Parameters of `androidpublisher.purchases.get`. */
export type GetPurchaseParams = PurchasePathParams & CommonQueryParams;

/** Parameters of `androidpublisher.purchases.cancel`. */
export type CancelPurchaseParams = PurchasePathParams & CommonQueryParams;

/** Per-call options. */
export interface RequestOptions {
  /** Caller owned signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Google API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/androidpublisher/v1/applications";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Substitute `{name}` placeholders, rejecting traversal prone values. */
function expandPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value === "." || value === ".." || /[/\\]/.test(value)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Google Play Developer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const purchase = await client.getSubscriptionPurchase({
 *   packageName: "com.some.thing",
 *   subscriptionId: "monthly001",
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

  /** Build a same-origin URL for an endpoint path plus query parameters. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}` —
   * checks whether a subscription purchase is valid and returns its expiry.
   */
  async getSubscriptionPurchase(
    params: GetPurchaseParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionPurchase> {
    const template = SDK_ENDPOINTS[0]?.path ?? "";
    const path = expandPath(template, {
      packageName: params.packageName,
      subscriptionId: params.subscriptionId,
      token: params.token,
    });
    return this.request<SubscriptionPurchase>("GET", path, this.queryOf(params), options);
  }

  /**
   * `POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel` —
   * cancels a purchase; the subscription stays valid until it expires.
   */
  async cancelSubscriptionPurchase(
    params: CancelPurchaseParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const template = SDK_ENDPOINTS[1]?.path ?? "";
    const path = expandPath(template, {
      packageName: params.packageName,
      subscriptionId: params.subscriptionId,
      token: params.token,
    });
    await this.request<void>("POST", path, this.queryOf(params), options);
  }

  private queryOf(params: CommonQueryParams): Record<string, QueryValue> {
    return {
      alt: params.alt,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauth_token,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      userIp: params.userIp,
    };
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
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
